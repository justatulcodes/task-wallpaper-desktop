# Running and Building Task Wallpaper App

This application is built with React, Vite, and Tauri. It uses a Rust backend to interface natively with the operating system to set the desktop wallpaper.

## Prerequisites
To run and build this application on your machine, you must have the required dependencies installed:

1. **Node.js**: Install the latest LTS version of [Node.js](https://nodejs.org/).
2. **Rust**: Install the Rust programming language via [Rustup](https://rustup.rs/).

### OS-Specific Requirements
- **macOS**: You need the Xcode Command Line Tools. Install them by running:
  ```bash
  xcode-select --install
  ```
- **Windows**: You need the Microsoft C++ Build Tools. Download them from the [Visual Studio Website](https://visualstudio.microsoft.com/visual-cpp-build-tools/), and ensure you install the "Desktop development with C++" workload along with the Windows 10/11 SDK.

---

## Running in Development Mode

To start the local development server with hot-reloading (for both React and Rust):

1. Open your terminal and navigate to the project directory:
   ```bash
   cd task-wallpaper-app
   ```
2. Install the Node dependencies (only required the first time):
   ```bash
   npm install
   ```
3. Start the Tauri development window:
   ```bash
   npm run tauri dev
   ```

---

## Building for Production (Distributing the App)

To create a native application bundle (`.app`/`.dmg` on macOS, or `.exe`/`.msi` on Windows) that you can share freely with anyone:

1. Open your terminal and navigate to the project directory:
   ```bash
   cd task-wallpaper-app
   ```
2. Run the Tauri build command:
   ```bash
   npm run tauri build
   ```

*Note: The first time you run this command, it may take a few minutes as it downloads and compiles all Rust crates in release mode.*

### Where to find the generated files:
Once the build process completes successfully, your compiled app will be placed in the following directory:
- **macOS**: `task-wallpaper-app/src-tauri/target/release/bundle/macos/` and `.../bundle/dmg/`
- **Windows**: `task-wallpaper-app/src-tauri/target/release/bundle/msi/`

You can take the generated `.dmg` (Mac) or `.msi` (Windows) file and share it directly with other users to install on their computers!

> **Important note for macOS Distribution:** By default, apps built on macOS that are not signed with an Apple Developer Certificate will show a warning when opened on another Mac ("App cannot be opened because the developer cannot be verified"). Users can bypass this by right-clicking the `.app` file and selecting "Open". To avoid this warning, you must sign your `.app` with an Apple Developer Account.
