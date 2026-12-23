# PDF VIEWER (C++17 + MuPDF + Dear ImGui + DirectX 11)

Lightweight Windows desktop PDF viewer engineered to stay under **150 MB RAM** on 500+ page books and scanned PDFs, featuring the embedded PDF logo icon and full Windows 10/11 **Default Apps** registration.

## Version 1 Features Included
- Open PDF via toolbar button (`Ctrl+O`), drag-and-drop (`WM_DROPFILES`), or Windows double-click / **Open with → PDF VIEWER** (Unicode command-line argument support)
- Registered in **Windows Settings → Apps → Default apps** so you can set **PDF VIEWER** as your default `.pdf` reader
- Embedded multi-resolution app logo icon (`resources/app.ico`) used for `PDFViewer.exe`, taskbar, installer, and `.pdf` files
- Continuous vertical scrolling with lightweight placeholder boxes for offscreen pages
- Zoom (`Ctrl+Wheel`, `+`/`-`) and Fit-to-Width
- Jump to page input + collapsible thumbnail & outline rail
- Light / Dark mode toggle (`theme.h`)
- Blue Light Filter popover (`Ctrl+B`): Off, Soft, Reading, Amber, Night, Warmth, Brightness, Tint entire window
- Remembers last page & theme in `%LOCALAPPDATA%\PDFViewer\last_page.ini`

## RAM Budget Rules Enforced
1. MuPDF store cache capped at **32 MB** (`fz_new_context(nullptr, nullptr, 32 * 1024 * 1024)`).
2. Only **visible pages + 1 above + 1 below** hold live DirectX 11 textures.
3. Offscreen textures call `srv->Release()` automatically in `PdfEngine::prune_textures()`.
4. CPU `fz_pixmap` is dropped immediately after GPU upload inside `fz_always`.
5. Zooming is **debounced 160 ms** so MuPDF re-rasterizes only after zooming stops.

## Build Steps (Windows MSVC)
1. Clone `ocornut/imgui` into `third_party/imgui`.
2. Build MuPDF with `/MT` and place it in `third_party/mupdf`.
3. Configure & build:
   ```powershell
   cmake -B build -A x64
   cmake --build build --config Release
   ```
4. Build the Windows installer (`PDF-VIEWER-Setup-x64.exe`):
   ```powershell
   & "C:\Program Files (x86)\Inno Setup 6\ISCC.exe" installer\pdf-viewer-setup.iss
   ```
