/* extension.js */

const { St, Clutter, Gio, GObject } = imports.gi;
const Main = imports.ui.main;
const Workspace = imports.ui.workspace;
const WorkspaceThumbnail = imports.ui.workspaceThumbnail;
const ExtensionUtils = imports.misc.extensionUtils;

let _settings;
let _originalWorkspaceInit;
let _originalThumbInit;
let _settingsSignal;

function _addLabelToActor(actor, metaWorkspace) {
    if (!metaWorkspace || actor._workspaceNamerLabel) return;

    // Use a high-visibility label
    const label = new St.Label({
        style_class: 'workspace-name-label',
        text: '...'
    });

    actor._workspaceNamerLabel = label;
    actor.add_child(label);
    
    // Ensure it's on top of windows in the preview
    label.set_z_position(100);

    // Position it at the bottom-center of the workspace preview
    label.add_constraint(new Clutter.AlignConstraint({
        source: actor,
        align_axis: Clutter.AlignAxis.X_AXIS,
        factor: 0.5
    }));
    label.add_constraint(new Clutter.AlignConstraint({
        source: actor,
        align_axis: Clutter.AlignAxis.Y_AXIS,
        factor: 0.9
    }));

    const update = () => {
        try {
            const index = metaWorkspace.index();
            const names = _settings ? _settings.get_strv('workspace-names') : [];
            if (names && names[index]) {
                label.text = names[index];
            } else {
                label.text = `Workspace ${index + 1}`;
            }
        } catch (e) {
            // Workspace might be destroyed
        }
    };

    update();
    
    // Listen for name changes in settings
    const id = _settings.connect('changed::workspace-names', update);
    
    label.connect('destroy', () => {
        if (_settings && id) _settings.disconnect(id);
        delete actor._workspaceNamerLabel;
    });
}

function _forEachWorkspaceActor(callback) {
    if (!Main.overview || !Main.overview._overview) return;
    
    const controls = Main.overview._overview.controls;
    if (!controls) return;

    // 1. Main Workspaces (Overview)
    if (controls._workspacesDisplay && controls._workspacesDisplay._workspacesViews) {
        controls._workspacesDisplay._workspacesViews.forEach(view => {
            if (view._workspaces) {
                view._workspaces.forEach(wsActor => {
                    // wsActor.metaWorkspace is usually available on the actor
                    if (wsActor.metaWorkspace) {
                        callback(wsActor, wsActor.metaWorkspace);
                    }
                });
            }
        });
    }

    // 2. Thumbnails (Sidebar or other views)
    if (controls._thumbnailsBox && controls._thumbnailsBox._thumbnails) {
        controls._thumbnailsBox._thumbnails.forEach(thumbActor => {
            if (thumbActor.metaWorkspace) {
                callback(thumbActor, thumbActor.metaWorkspace);
            }
        });
    }
}

class Extension {
    constructor() {
        this._desktopSettings = null;
    }

    enable() {
        _settings = ExtensionUtils.getSettings('org.gnome.shell.extensions.workspace-namer');
        this._desktopSettings = new Gio.Settings({ schema_id: 'org.gnome.desktop.wm.preferences' });
        
        // Initial sync and listen for changes to update EWMH names
        this._syncNames();
        _settingsSignal = _settings.connect('changed::workspace-names', () => this._syncNames());

        // Patch Workspace (Main previews in center)
        if (!_originalWorkspaceInit && Workspace && Workspace.Workspace) {
            _originalWorkspaceInit = Workspace.Workspace.prototype._init;
            Workspace.Workspace.prototype._init = function(metaWorkspace, monitorIndex, ...args) {
                _originalWorkspaceInit.call(this, metaWorkspace, monitorIndex, ...args);
                _addLabelToActor(this, metaWorkspace);
            };
        }

        // Patch WorkspaceThumbnail (Sidebar thumbnails)
        if (!_originalThumbInit && WorkspaceThumbnail && WorkspaceThumbnail.WorkspaceThumbnail) {
            _originalThumbInit = WorkspaceThumbnail.WorkspaceThumbnail.prototype._init;
            WorkspaceThumbnail.WorkspaceThumbnail.prototype._init = function(metaWorkspace, monitorIndex, ...args) {
                _originalThumbInit.call(this, metaWorkspace, monitorIndex, ...args);
                _addLabelToActor(this, metaWorkspace);
            };
        }

        // Apply to existing workspaces (The Fix)
        _forEachWorkspaceActor((actor, metaWorkspace) => {
            _addLabelToActor(actor, metaWorkspace);
        });
        
        global.log("WorkspaceNamer: Extension enabled and patched.");
    }

    disable() {
        // Remove labels from existing actors
        _forEachWorkspaceActor((actor) => {
            if (actor._workspaceNamerLabel) {
                actor._workspaceNamerLabel.destroy();
                // actor._workspaceNamerLabel is deleted by the destroy handler, but good to ensure
                delete actor._workspaceNamerLabel;
            }
        });

        // Restore original functions
        if (_originalWorkspaceInit) {
            Workspace.Workspace.prototype._init = _originalWorkspaceInit;
            _originalWorkspaceInit = null;
        }
        if (_originalThumbInit) {
            WorkspaceThumbnail.WorkspaceThumbnail.prototype._init = _originalThumbInit;
            _originalThumbInit = null;
        }
        
        if (_settingsSignal) {
            _settings.disconnect(_settingsSignal);
            _settingsSignal = null;
        }
        
        _settings = null;
        this._desktopSettings = null;
    }

    _syncNames() {
        if (_settings && this._desktopSettings) {
            let names = _settings.get_strv('workspace-names');
            this._desktopSettings.set_strv('workspace-names', names);
        }
    }
}

function init() {
    return new Extension();
}