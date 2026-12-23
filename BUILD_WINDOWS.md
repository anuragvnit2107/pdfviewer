# Building & Distributing PDF VIEWER (GitHub Actions + Windows Installer)

This repository contains both:
1. **The React + Vite Web Preview** (runs in any browser or on GitHub Pages)
2. **The Native Windows App (`PDFViewer.exe`) & Setup Installer (`PDF-VIEWER-Setup-x64.exe`)** under `native/`, built with C++17 + MuPDF + Dear ImGui (DirectX 11) and your embedded PDF logo icon (`native/resources/app.ico`).

## 1. Build Automatically in GitHub Actions (No local compiler needed)
1. Upload/push this project to a GitHub repository.
2. Open the **Actions** tab on GitHub and click **Build PDF VIEWER (Web + Windows Installer)**.
   - It runs automatically on every push to `main` / `master`.
   - You can also click **Run workflow** at any time to trigger a fresh build manually.
3. When the job finishes, scroll down to **Artifacts** and download:
   - **`PDF-VIEWER-Setup-x64`** — distributable Windows installer (`PDF-VIEWER-Setup-x64.exe`)
   - **`PDF-VIEWER-Portable-x64`** — standalone `PDFViewer.exe`
   - **`pdf-viewer-web-dist`** — static web build ready for GitHub Pages

To automatically create a **GitHub Release** with both `.exe` files attached:
```bash
git tag v1.0.0
git push origin v1.0.0
```

## 2. Set PDF VIEWER as Your Default PDF Viewer on Windows 10 / 11
1. Run **`PDF-VIEWER-Setup-x64.exe`** and keep **"Register PDF VIEWER as a .pdf viewer"** checked.
2. At the end of setup, check **"Open Windows Default Apps settings to set PDF VIEWER as your default .pdf viewer"** (or go to **Windows Settings → Apps → Default apps**).
3. Search for **PDF VIEWER** (or `.pdf`), select **PDF VIEWER**, and click **Set default**.
4. From then on, double-clicking any `.pdf` file in File Explorer opens it directly inside **PDF VIEWER** with the same PDF logo icon.

You can also open **PDF VIEWER → RAM/Info tab → Set as Default PDF App** at any time.

## 3. Build Locally on Windows (Optional)
Requirements: Visual Studio 2022 (Desktop development with C++), CMake 3.20+, Git, and [Inno Setup 6](https://jrsoftware.org/isdl.php).

```powershell
# 1. Clone Dear ImGui and MuPDF into native/third_party
git clone --depth 1 --branch v1.91.8 https://github.com/ocornut/imgui.git native/third_party/imgui
git clone --depth 1 --recursive --branch 1.25.2 https://github.com/ArtifexSoftware/mupdf.git native/third_party/mupdf

# 2. Build MuPDF static libs (/MT Release x64) inside Developer Command Prompt
cd native\third_party\mupdf
msbuild platform\win32\mupdf.sln /p:Configuration=Release /p:Platform=x64 /p:RuntimeLibrary=MultiThreaded /m /t:libthirdparty;libresources;libmupdf
cd ..\..\..

# 3. Compile PDFViewer.exe (with embedded app.ico)
cmake -S native -B native/build -A x64
cmake --build native/build --config Release

# 4. Build PDF-VIEWER-Setup-x64.exe installer
& "C:\Program Files (x86)\Inno Setup 6\ISCC.exe" native\installer\pdf-viewer-setup.iss
```
