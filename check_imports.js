const { St, Clutter } = imports.gi;
const Main = imports.ui.main;
try {
    const Workspace = imports.ui.workspace;
    print("imports.ui.workspace exists");
    if (Workspace.Workspace) print("Workspace class found");
} catch (e) {
    print("Error: " + e);
}
