cmake_minimum_required(VERSION 3.20)
project(PDFViewer LANGUAGES CXX RC)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# Match MuPDF 1.25.2's official Release|x64 CRT (/MD = MultiThreadedDLL).
# (libmupdf.vcxproj and all its companion libs hardcode MultiThreadedDLL.)
set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>DLL")

set(IMGUI_DIR "${CMAKE_SOURCE_DIR}/third_party/imgui")
set(MUPDF_DIR "${CMAKE_SOURCE_DIR}/third_party/mupdf")
set(MUPDF_LIB_DIR "${MUPDF_DIR}/platform/win32/x64/Release")

if(NOT EXISTS "${MUPDF_LIB_DIR}/libmupdf.lib")
    message(FATAL_ERROR "Missing ${MUPDF_LIB_DIR}/libmupdf.lib. Build MuPDF Release|x64 first.")
endif()

add_executable(PDFViewer WIN32
    src/main.cpp
    src/pdf_engine.cpp
    src/reader_ui.cpp
    resources/app.rc
    "${IMGUI_DIR}/imgui.cpp"
    "${IMGUI_DIR}/imgui_draw.cpp"
    "${IMGUI_DIR}/imgui_tables.cpp"
    "${IMGUI_DIR}/imgui_widgets.cpp"
    "${IMGUI_DIR}/backends/imgui_impl_win32.cpp"
    "${IMGUI_DIR}/backends/imgui_impl_dx11.cpp"
)

target_compile_definitions(PDFViewer PRIVATE
    NOMINMAX
    WIN32_LEAN_AND_MEAN
    UNICODE
    _UNICODE
    _CRT_SECURE_NO_WARNINGS
)

target_include_directories(PDFViewer PRIVATE
    src
    resources
    "${IMGUI_DIR}"
    "${IMGUI_DIR}/backends"
    "${MUPDF_DIR}/include"
)

target_link_directories(PDFViewer PRIVATE
    "${MUPDF_LIB_DIR}"
)

# Link libmupdf and companion static libs built by MuPDF 1.25.2.
# Intentionally omit libresources.lib because libmupdf.lib already embeds it
# via LinkLibraryDependencies=true (and libresources compiles dummy.c as /MT).
set(MUPDF_LINK_LIBS libmupdf)
foreach(_lib libthirdparty libpkcs7 libextract libharfbuzz libtesseract libleptonica libfonts)
    if(EXISTS "${MUPDF_LIB_DIR}/${_lib}.lib")
        list(APPEND MUPDF_LINK_LIBS "${_lib}")
    endif()
endforeach()

target_link_libraries(PDFViewer PRIVATE
    ${MUPDF_LINK_LIBS}
    d3d11
    dxgi
    dwmapi
    comdlg32
    shell32
    user32
    gdi32
    advapi32
    ole32
    oleaut32
    uuid
    winspool
    ws2_32
)

if(MSVC)
    target_compile_options(PDFViewer PRIVATE /utf-8 /W3)
endif()
