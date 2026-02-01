const { Adw, Gio, Gtk } = imports.gi;
const ExtensionUtils = imports.misc.extensionUtils;

function init() {
}

function fillPreferencesWindow(window) {
    const settings = ExtensionUtils.getSettings('org.gnome.shell.extensions.workspace-namer');

    const page = new Adw.PreferencesPage();
    const group = new Adw.PreferencesGroup({ title: 'Workspace Names' });
    page.add(group);

    const helperLabel = new Gtk.Label({
        label: 'Enter one workspace name per line. The names will be applied in order.',
        wrap: true,
        xalign: 0,
        margin_bottom: 10,
        margin_top: 10,
        margin_start: 10,
        margin_end: 10
    });
    group.add(helperLabel);

    const textView = new Gtk.TextView({
        bottom_margin: 10,
        top_margin: 10,
        left_margin: 10,
        right_margin: 10
    });
    
    const buffer = textView.get_buffer();
    
    // Load current values
    let currentNames = settings.get_strv('workspace-names');
    if (currentNames) {
        buffer.set_text(currentNames.join('\n'), -1);
    }
    
    // Save on change
    buffer.connect('changed', () => {
        const text = buffer.get_text(buffer.get_start_iter(), buffer.get_end_iter(), false);
        const lines = text.split('\n');
        // Filter empty lines only if you want to avoid empty names, 
        // but sometimes users might want to skip a workspace name?
        // Let's filter purely empty lines at the end, but keep intermediates if they want blank.
        // Actually, easiest is just split.
        // But `gsettings` expects `as` (array of strings).
        
        // Let's trim the array to remove trailing empty strings if likely from newline at EOF
        while(lines.length > 0 && lines[lines.length - 1] === '') {
            lines.pop();
        }
        
        settings.set_strv('workspace-names', lines);
    });

    const scrolled = new Gtk.ScrolledWindow({
        child: textView,
        hscrollbar_policy: Gtk.PolicyType.NEVER,
        min_content_height: 200,
        has_frame: true
    });
    
    group.add(scrolled);

    window.add(page);
}
