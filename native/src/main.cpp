#ifndef NOMINMAX
#define NOMINMAX
#endif
#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif

#include "pdf_engine.h"
#include "reader_ui.h"
#include "theme.h"
#include "../resources/resource.h"

#include "imgui.h"
#include "imgui_impl_win32.h"
#include "imgui_impl_dx11.h"

#include <d3d11.h>
#include <dwmapi.h>
#include <shellapi.h>
#include <tchar.h>
#include <cstring>
#include <string>
#include <vector>

#ifndef DWMWA_USE_IMMERSIVE_DARK_MODE
#define DWMWA_USE_IMMERSIVE_DARK_MODE 20
#endif

static ID3D11Device*             g_pd3dDevice = nullptr;
static ID3D11DeviceContext*      g_pd3dDeviceContext = nullptr;
static IDXGISwapChain*           g_pSwapChain = nullptr;
static ID3D11RenderTargetView*   g_mainRenderTargetView = nullptr;
static ID3D11ShaderResourceView* g_logoSRV = nullptr;
static ReaderUI*                 g_readerUI = nullptr;

extern IMGUI_IMPL_API LRESULT ImGui_ImplWin32_WndProcHandler(HWND, UINT, WPARAM, LPARAM);

static void EnablePerMonitorDpiAwareness() {
    HMODULE user32 = GetModuleHandleW(L"user32.dll");
    if (!user32) return;
    using SetDpiCtxFn = BOOL(WINAPI*)(DPI_AWARENESS_CONTEXT);
    auto fn = reinterpret_cast<SetDpiCtxFn>(
        GetProcAddress(user32, "SetProcessDpiAwarenessContext"));
    if (fn) {
        fn(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
    }
}

static float GetWindowDpiScale(HWND hwnd) {
    HMODULE user32 = GetModuleHandleW(L"user32.dll");
    if (user32) {
        using GetDpiForWindowFn = UINT(WINAPI*)(HWND);
        auto fn = reinterpret_cast<GetDpiForWindowFn>(
            GetProcAddress(user32, "GetDpiForWindow"));
        if (fn) {
            UINT dpi = fn(hwnd);
            if (dpi >= 72 && dpi <= 384) {
                return static_cast<float>(dpi) / 96.0f;
            }
        }
    }
    return 1.0f;
}

static void SyncTitlebarTheme(HWND hwnd, bool dark_mode) {
    if (!hwnd) return;
    BOOL use_dark = dark_mode ? TRUE : FALSE;
    DwmSetWindowAttribute(hwnd, DWMWA_USE_IMMERSIVE_DARK_MODE, &use_dark, sizeof(use_dark));
}

static std::string WideToUtf8(const wchar_t* wstr) {
    if (!wstr || !*wstr) return {};
    int len = WideCharToMultiByte(CP_UTF8, 0, wstr, -1, nullptr, 0, nullptr, nullptr);
    if (len <= 1) return {};
    std::string out(static_cast<size_t>(len - 1), '\0');
    WideCharToMultiByte(CP_UTF8, 0, wstr, -1, out.data(), len, nullptr, nullptr);
    return out;
}

// Rasterize the embedded multi-resolution app.ico straight into a crisp DX11 texture.
static ID3D11ShaderResourceView* CreateLogoTextureFromIcon(
    ID3D11Device* device, HINSTANCE hInstance, int resource_id, int size) {
    if (!device || size <= 0) return nullptr;

    HICON hIcon = static_cast<HICON>(LoadImageW(
        hInstance, MAKEINTRESOURCEW(resource_id), IMAGE_ICON, size, size, LR_DEFAULTCOLOR));
    if (!hIcon) return nullptr;

    BITMAPINFO bmi = {};
    bmi.bmiHeader.biSize = sizeof(BITMAPINFOHEADER);
    bmi.bmiHeader.biWidth = size;
    bmi.bmiHeader.biHeight = -size; // top-down
    bmi.bmiHeader.biPlanes = 1;
    bmi.bmiHeader.biBitCount = 32;
    bmi.bmiHeader.biCompression = BI_RGB;

    void* bits = nullptr;
    HDC screen_dc = GetDC(nullptr);
    HDC mem_dc = CreateCompatibleDC(screen_dc);
    HBITMAP dib = CreateDIBSection(mem_dc, &bmi, DIB_RGB_COLORS, &bits, nullptr, 0);

    ID3D11ShaderResourceView* srv = nullptr;
    if (dib && bits) {
        HGDIOBJ old = SelectObject(mem_dc, dib);
        std::memset(bits, 0, static_cast<size_t>(size) * static_cast<size_t>(size) * 4);
        DrawIconEx(mem_dc, 0, 0, hIcon, size, size, 0, nullptr, DI_NORMAL);
        SelectObject(mem_dc, old);

        D3D11_TEXTURE2D_DESC desc = {};
        desc.Width = static_cast<UINT>(size);
        desc.Height = static_cast<UINT>(size);
        desc.MipLevels = 1;
        desc.ArraySize = 1;
        desc.Format = DXGI_FORMAT_B8G8R8A8_UNORM;
        desc.SampleDesc.Count = 1;
        desc.Usage = D3D11_USAGE_IMMUTABLE;
        desc.BindFlags = D3D11_BIND_SHADER_RESOURCE;

        D3D11_SUBRESOURCE_DATA init_data = {};
        init_data.pSysMem = bits;
        init_data.SysMemPitch = static_cast<UINT>(size * 4);

        ID3D11Texture2D* tex = nullptr;
        if (SUCCEEDED(device->CreateTexture2D(&desc, &init_data, &tex))) {
            device->CreateShaderResourceView(tex, nullptr, &srv);
            tex->Release();
        }
    }

    if (dib) DeleteObject(dib);
    if (mem_dc) DeleteDC(mem_dc);
    if (screen_dc) ReleaseDC(nullptr, screen_dc);
    DestroyIcon(hIcon);
    return srv;
}

static void CreateRenderTarget() {
    ID3D11Texture2D* pBackBuffer = nullptr;
    g_pSwapChain->GetBuffer(0, IID_PPV_ARGS(&pBackBuffer));
    g_pd3dDevice->CreateRenderTargetView(pBackBuffer, nullptr, &g_mainRenderTargetView);
    pBackBuffer->Release();
}

static void CleanupRenderTarget() {
    if (g_mainRenderTargetView) { g_mainRenderTargetView->Release(); g_mainRenderTargetView = nullptr; }
}

static bool CreateDeviceD3D(HWND hWnd) {
    DXGI_SWAP_CHAIN_DESC sd = {};
    sd.BufferCount = 2;
    sd.BufferDesc.Format = DXGI_FORMAT_R8G8B8A8_UNORM;
    sd.BufferUsage = DXGI_USAGE_RENDER_TARGET_OUTPUT;
    sd.OutputWindow = hWnd;
    sd.SampleDesc.Count = 1;
    sd.Windowed = TRUE;
    sd.SwapEffect = DXGI_SWAP_EFFECT_DISCARD;

    D3D_FEATURE_LEVEL featureLevel;
    const D3D_FEATURE_LEVEL levels[] = { D3D_FEATURE_LEVEL_11_0, D3D_FEATURE_LEVEL_10_0 };
    if (FAILED(D3D11CreateDeviceAndSwapChain(nullptr, D3D_DRIVER_TYPE_HARDWARE, nullptr, 0,
        levels, 2, D3D11_SDK_VERSION, &sd, &g_pSwapChain, &g_pd3dDevice, &featureLevel, &g_pd3dDeviceContext))) {
        return false;
    }
    CreateRenderTarget();
    return true;
}

static void CleanupDeviceD3D() {
    if (g_logoSRV) { g_logoSRV->Release(); g_logoSRV = nullptr; }
    CleanupRenderTarget();
    if (g_pSwapChain) { g_pSwapChain->Release(); g_pSwapChain = nullptr; }
    if (g_pd3dDeviceContext) { g_pd3dDeviceContext->Release(); g_pd3dDeviceContext = nullptr; }
    if (g_pd3dDevice) { g_pd3dDevice->Release(); g_pd3dDevice = nullptr; }
}

LRESULT WINAPI WndProc(HWND hWnd, UINT msg, WPARAM wParam, LPARAM lParam) {
    if (ImGui_ImplWin32_WndProcHandler(hWnd, msg, wParam, lParam)) return true;

    switch (msg) {
        case WM_DROPFILES: {
            HDROP drop = reinterpret_cast<HDROP>(wParam);
            UINT needed = DragQueryFileW(drop, 0, nullptr, 0);
            if (needed > 0 && g_readerUI) {
                std::wstring path_w(needed + 1, L'\0');
                if (DragQueryFileW(drop, 0, path_w.data(), needed + 1)) {
                    g_readerUI->on_file_dropped(WideToUtf8(path_w.c_str()));
                }
            }
            DragFinish(drop);
            return 0;
        }
        case WM_SIZE:
            if (g_pd3dDevice && wParam != SIZE_MINIMIZED) {
                CleanupRenderTarget();
                g_pSwapChain->ResizeBuffers(0, LOWORD(lParam), HIWORD(lParam), DXGI_FORMAT_UNKNOWN, 0);
                CreateRenderTarget();
            }
            return 0;
        case WM_DESTROY:
            PostQuitMessage(0);
            return 0;
    }
    return DefWindowProcW(hWnd, msg, wParam, lParam);
}

int WINAPI WinMain(HINSTANCE hInstance, HINSTANCE, LPSTR, int) {
    EnablePerMonitorDpiAwareness();

    HICON hIconBig = static_cast<HICON>(LoadImageW(
        hInstance, MAKEINTRESOURCEW(IDI_APP_ICON), IMAGE_ICON,
        GetSystemMetrics(SM_CXICON), GetSystemMetrics(SM_CYICON), LR_DEFAULTCOLOR));
    HICON hIconSmall = static_cast<HICON>(LoadImageW(
        hInstance, MAKEINTRESOURCEW(IDI_APP_ICON), IMAGE_ICON,
        GetSystemMetrics(SM_CXSMICON), GetSystemMetrics(SM_CYSMICON), LR_DEFAULTCOLOR));

    WNDCLASSEXW wc = { sizeof(wc), CS_CLASSDC, WndProc, 0, 0, hInstance,
        hIconBig, LoadCursorW(nullptr, MAKEINTRESOURCEW(32512)), nullptr, nullptr, L"PDFViewerWindow", hIconSmall };
    RegisterClassExW(&wc);

    HWND hwnd = CreateWindowW(wc.lpszClassName, L"PDF VIEWER",
        WS_OVERLAPPEDWINDOW, CW_USEDEFAULT, CW_USEDEFAULT, 1280, 820, nullptr, nullptr, hInstance, nullptr);
    if (hIconBig)   SendMessageW(hwnd, WM_SETICON, ICON_BIG,   reinterpret_cast<LPARAM>(hIconBig));
    if (hIconSmall) SendMessageW(hwnd, WM_SETICON, ICON_SMALL, reinterpret_cast<LPARAM>(hIconSmall));
    DragAcceptFiles(hwnd, TRUE);

    if (!CreateDeviceD3D(hwnd)) {
        CleanupDeviceD3D();
        UnregisterClassW(wc.lpszClassName, hInstance);
        return 1;
    }

    float dpi_scale = GetWindowDpiScale(hwnd);

    ShowWindow(hwnd, SW_SHOWDEFAULT);
    UpdateWindow(hwnd);

    IMGUI_CHECKVERSION();
    ImGui::CreateContext();

    // Load crisp Windows Segoe UI regular + bold fonts scaled for monitor DPI.
    ImGuiIO& io = ImGui::GetIO();
    io.IniFilename = nullptr; // keep app folder clean; state lives in %LOCALAPPDATA%\PDFViewer
    ImFont* font_regular = nullptr;
    ImFont* font_bold = nullptr;
    ImFont* font_small = nullptr;

    ImFontConfig font_cfg;
    font_cfg.OversampleH = 3;
    font_cfg.OversampleV = 2;
    font_cfg.PixelSnapH = true;

    wchar_t win_dir[MAX_PATH] = {};
    if (GetWindowsDirectoryW(win_dir, MAX_PATH) > 0) {
        std::string fonts_dir = WideToUtf8(win_dir) + "\\Fonts\\";
        std::string segoe_reg  = fonts_dir + "segoeui.ttf";
        std::string segoe_bold = fonts_dir + "segoeuib.ttf";
        std::string arial_reg  = fonts_dir + "arial.ttf";
        std::string arial_bold = fonts_dir + "arialbd.ttf";

        const char* reg_path = (GetFileAttributesA(segoe_reg.c_str()) != INVALID_FILE_ATTRIBUTES)
            ? segoe_reg.c_str()
            : ((GetFileAttributesA(arial_reg.c_str()) != INVALID_FILE_ATTRIBUTES) ? arial_reg.c_str() : nullptr);
        const char* bold_path = (GetFileAttributesA(segoe_bold.c_str()) != INVALID_FILE_ATTRIBUTES)
            ? segoe_bold.c_str()
            : ((GetFileAttributesA(arial_bold.c_str()) != INVALID_FILE_ATTRIBUTES) ? arial_bold.c_str() : reg_path);

        if (reg_path) {
            font_regular = io.Fonts->AddFontFromFileTTF(reg_path, 16.0f * dpi_scale, &font_cfg);
            font_small   = io.Fonts->AddFontFromFileTTF(reg_path, 13.5f * dpi_scale, &font_cfg);
        }
        if (bold_path) {
            font_bold = io.Fonts->AddFontFromFileTTF(bold_path, 16.5f * dpi_scale, &font_cfg);
        }
    }

    ImGui_ImplWin32_Init(hwnd);
    ImGui_ImplDX11_Init(g_pd3dDevice, g_pd3dDeviceContext);

    g_logoSRV = CreateLogoTextureFromIcon(g_pd3dDevice, hInstance, IDI_APP_ICON, 256);

    PdfEngine engine;
    engine.init(g_pd3dDevice);

    ReaderUI ui(engine, hwnd);
    ui.set_dpi_scale(dpi_scale);
    ui.set_fonts(font_regular, font_bold, font_small);
    ui.set_logo_texture(g_logoSRV);
    ui.set_titlebar_sync([hwnd](bool dark) { SyncTitlebarTheme(hwnd, dark); });
    apply_pdf_viewer_style(ui.theme(), ui.dark_mode(), dpi_scale);
    SyncTitlebarTheme(hwnd, ui.dark_mode());
    g_readerUI = &ui;

    // Open any PDF file passed on the command line (Explorer double-click / default app).
    int argc = 0;
    LPWSTR* argv = CommandLineToArgvW(GetCommandLineW(), &argc);
    if (argv) {
        if (argc > 1 && argv[1] && argv[1][0] != L'\0') {
            std::string initial_path = WideToUtf8(argv[1]);
            if (!initial_path.empty()) {
                ui.on_file_dropped(initial_path);
            }
        }
        LocalFree(argv);
    }

    MSG msg = {};
    while (msg.message != WM_QUIT) {
        if (PeekMessage(&msg, nullptr, 0U, 0U, PM_REMOVE)) {
            TranslateMessage(&msg);
            DispatchMessage(&msg);
            continue;
        }

        ImGui_ImplDX11_NewFrame();
        ImGui_ImplWin32_NewFrame();
        ImGui::NewFrame();

        ui.render_frame();

        ImGui::Render();
        const ReaderPalette p = get_theme_palette(ui.theme(), ui.dark_mode());
        const float clear_color[4] = { p.app_bg.x, p.app_bg.y, p.app_bg.z, 1.0f };
        g_pd3dDeviceContext->OMSetRenderTargets(1, &g_mainRenderTargetView, nullptr);
        g_pd3dDeviceContext->ClearRenderTargetView(g_mainRenderTargetView, clear_color);
        ImGui_ImplDX11_RenderDrawData(ImGui::GetDrawData());
        g_pSwapChain->Present(1, 0); // VSync keeps idle CPU near 0%
    }

    ui.save_state();
    g_readerUI = nullptr;
    engine.shutdown();

    ImGui_ImplDX11_Shutdown();
    ImGui_ImplWin32_Shutdown();
    ImGui::DestroyContext();
    CleanupDeviceD3D();
    DestroyWindow(hwnd);
    UnregisterClassW(wc.lpszClassName, hInstance);
    return 0;
}
