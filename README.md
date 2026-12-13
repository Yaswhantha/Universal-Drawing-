# 🎨 Universal Drawing Studio

### Professional Drawing • Vector Design • Image Editing • CAD • AI Design Assistant

<p align="center">
  **One Desktop Application. Unlimited Creative Possibilities.**
</p>

---

## 🚀 About the Project

**Universal Drawing Studio** is a desktop application project designed to bring professional drawing, graphic design, vector illustration, image editing, technical drawing, CAD, and AI-assisted design into one unified workspace.

The goal is to provide an intuitive yet powerful environment for designers, students, engineers, artists, and creative professionals.

The application is being developed with a modular architecture to support advanced tools, customizable workspaces, reliable document management, and future expansion.

**Current development version:** V6.0 Development  
**Project status:** In Development  
**Platform:** Windows Desktop  
**Repository:** `universal-drawing-studio`

> Note: V6.0 describes the development target. Features listed in the roadmap are not necessarily implemented or available in the current build.

---

## ✨ Main Features and Development Goals

### 1. Drawing Studio
- Pencil and brush tools
- Eraser
- Shapes and custom shapes
- Freeform drawing
- Selection and transformation
- Alignment and distribution
- Object grouping
- Fill and stroke controls

### 2. Vector Design Studio
- Pen tool
- Bezier curves
- Anchor-point editing
- Editable vector paths
- Boolean operations
- Shape Builder
- SVG import and export
- Custom vector shape library

### 3. Image Editing Studio
- Crop and resize
- Rotate and flip
- Image masking
- Background removal
- Brightness and contrast
- Color adjustment
- Image filters
- Shadows and effects
- Transparent image support

### 4. CAD and Technical Drawing
- Precision drawing
- Lines, circles, arcs and polylines
- Coordinate-based drawing
- Object snapping
- Grid snapping
- Offset, trim and extend
- Fillet and chamfer
- CAD layers
- Technical annotations

### 5. CAD Dimension Engine
- Linear dimensions
- Horizontal and vertical dimensions
- Aligned dimensions
- Angular dimensions
- Radius dimensions
- Diameter dimensions
- Arc-length dimensions
- Associative measurements
- Inches, feet, millimeters and centimeters
- Custom dimension styles

### 6. Custom Shape Creator
- Polygon creation
- Freeform paths
- Bezier curves
- Anchor-point editing
- Smooth and corner nodes
- Path joining and splitting
- Boolean geometry
- Shape customization
- Reusable shape library

### 7. Diagram Studio
- Flowcharts
- Mind maps
- Network diagrams
- UML diagrams
- ER diagrams
- Organization charts
- Architecture diagrams
- Smart connectors

### 8. AI Design Assistant
An application-specific AI assistant designed to help users create and edit designs through natural-language instructions.

Planned capabilities:
- Generate design plans from prompts
- Create custom shapes
- Create diagrams
- Assist with CAD drawings
- Modify selected objects
- Suggest colors and layouts
- Assist with image editing
- Explain application tools
- Execute supported canvas operations

**AI restriction:** The assistant is intended exclusively for tasks supported by Universal Drawing Studio.

### 9. Professional Canvas
- Custom canvas dimensions
- Multiple artboards
- Zoom and pan
- Optional grid
- Optional rulers
- Optional guides
- Smart snapping
- Custom canvas backgrounds
- Multiple measurement units

Grid and rulers are designed to be independently controlled from the View menu and hidden by default.

### 10. Project Management
- Project creation
- Save and load
- Autosave
- Recent projects
- Project duplication
- Layer management
- Version history
- Recovery system
- Project backup

### 11. Import and Export

Planned supported formats, subject to implementation and compatibility testing:

| Format | Purpose |
|---|---|
| PNG | Image export |
| JPG / JPEG | Image export |
| WebP | Image export |
| SVG | Vector graphics |
| PDF | Documents |
| DXF | CAD drawings |

---

## 🖥️ User Interface

The application aims to provide a professional desktop workspace.

| Area | Purpose |
|---|---|
| Top Menu | File, Edit, View, Object, Image, Layer, CAD, Tools |
| Left Sidebar | Drawing and editing tools |
| Center Workspace | Main drawing canvas |
| Right Sidebar | Properties, layers and settings |
| Bottom Status Bar | Coordinates, units, zoom and snapping |

The interface is designed to support customizable panels and responsive window layouts.

---

## 🛠️ Technology Stack

The exact technology stack depends on the existing project implementation.

| Component | Technology |
|---|---|
| Programming Language | To be documented |
| Desktop Framework | To be documented |
| Canvas Rendering | To be documented |
| Image Processing | To be documented |
| Vector Engine | To be documented |
| CAD Engine | To be documented |
| AI Integration | Configurable local/cloud providers |
| Version Control | Git |
| Source Hosting | GitHub |
| Automated Testing | Project-dependent |

Update this section with the actual libraries and frameworks used by the project.

---

## 📂 Project Structure

The intended modular organization is:

```text
Universal-Drawing-Studio/
│
├── src/
│   ├── core/
│   ├── canvas/
│   ├── drawing/
│   ├── vector/
│   ├── custom_shapes/
│   ├── image_editor/
│   ├── cad/
│   ├── dimensions/
│   ├── diagrams/
│   ├── ai_assistant/
│   ├── layers/
│   ├── document/
│   └── export/
│
├── assets/
│   ├── icons/
│   ├── logos/
│   └── templates/
│
├── tests/
│
├── docs/
│
├── .github/
│   └── workflows/
│
├── .gitignore
├── .env.example
├── README.md
├── CHANGELOG.md
├── CONTRIBUTING.md
└── LICENSE
```

The actual folder structure may differ according to the current application's architecture.

---

## 💻 Installation

### Requirements

- Windows 10 or Windows 11
- Git
- Project-specific runtime and dependencies
- Supported desktop application framework

### Step 1: Clone the Repository

```bash
git clone https://github.com/YOUR-USERNAME/universal-drawing-studio.git
```

### Step 2: Open the Project

```bash
cd universal-drawing-studio
```

### Step 3: Install Dependencies

Install the dependencies required by the actual project framework.

Refer to the relevant dependency files and installation documentation.

### Step 4: Configure Environment Variables

Create a local `.env` file when required.

Use `.env.example` as a reference.

Never publish real API keys or passwords to GitHub.

### Step 5: Run the Application

Use the development command documented for the actual desktop framework.

### Step 6: Build the Windows Application

Follow the project's Windows production build instructions.

> Installation and build commands must be updated after confirming the actual technology stack.

---

## 🧪 Testing

Testing is an important part of Universal Drawing Studio development.

The test suite is intended to cover:

- Drawing tools
- Object selection and transformation
- Custom shape creation
- Vector path editing
- Image cropping
- Image processing
- CAD geometry
- Dimension calculations
- Grid and ruler visibility
- Layer operations
- Undo and redo
- AI operations
- Project save and load
- Import and export

Only tests that have actually been executed should be reported as passing.

---

## 🗺️ Development Roadmap

| Version | Development Focus |
|---|---|
| V1–V4 | Previous application development |
| V5 | Drawing and editing improvements |
| V5.2 | Custom shape and CAD repairs |
| V6.0 | Advanced vector, CAD and AI architecture |
| V6.1 | Stability, performance and usability |
| V7.0 | Future major improvements |

### V6.0 Priorities

- Upgrade Custom Shape Creator
- Improve vector geometry operations
- Repair CAD dimension calculations
- Implement associative measurements
- Improve parametric CAD
- Upgrade image editing
- Improve AI-to-canvas execution
- Improve project management
- Improve application stability

---

## 🔐 Security

Security is important.

- Do not store API keys in source code.
- Do not commit private credentials.
- Use environment variables for local configuration.
- Protect user project files.
- Validate imported files.
- Handle AI provider credentials securely.
- Review external dependencies regularly.

---

## 🤝 Contributing

Contributions and improvement suggestions are welcome.

Before contributing:

1. Review the existing source code.
2. Check existing GitHub Issues.
3. Create a development branch.
4. Make focused changes.
5. Test the affected functionality.
6. Submit a Pull Request.

Example:

```bash
git switch -c feature/new-drawing-tool
git add .
git commit -m "Add new drawing tool"
git push -u origin feature/new-drawing-tool
```

---

## 🐛 Bug Reports and Feature Requests

Use GitHub Issues to report:

- Application crashes
- Non-functional tools
- Incorrect drawing operations
- CAD measurement errors
- Rendering problems
- Image editing bugs
- AI assistant problems
- Performance issues

Include:
- Operating system
- Application version
- Steps to reproduce
- Expected result
- Actual result
- Screenshots when helpful

---

## 📦 Releases

Official Windows builds will be published through GitHub Releases when available.

Planned release assets:

- Windows Installer
- Portable Windows Package
- Source Code
- Release Notes
- Version Changelog

Check the Releases page for available downloads.

---

## 📜 License

A license has not yet been selected.

Until a license is added, the project should not be assumed to grant permission to copy, redistribute, modify, or commercially use its source code.

---

## 📞 Project Information

**Project:** Universal Drawing Studio  
**Repository:** universal-drawing-studio  
**Developer:** Yashwantha  
**Platform:** Windows Desktop  
**Current Development Target:** V6.0

---

<p align="center">

### Universal Drawing Studio

**Draw • Design • Create • Engineer**

*One workspace for creative and technical design.*

</p>
