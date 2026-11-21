const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

const EXCLUDE_DIRS = ['node_modules', '.git'];

const build = () => {
    const apps = collectApps();
    const json = JSON.stringify(apps, null, 4);
    const content = 'window.APPS = ' + json + ';\n';
    fs.writeFileSync(path.join(ROOT, 'apps.js'), content, 'utf8');
    console.log('apps.js を生成しました: ' + apps.length + ' 件');
    for (const app of apps) {
        console.log('  - ' + app.id + ' (' + app.title + ')');
    }
};

const collectApps = () => {
    const entries = fs.readdirSync(ROOT, { withFileTypes: true });
    const apps = [];
    for (const entry of entries) {
        if (!entry.isDirectory()) {
            continue;
        }
        if (!isAppDir(entry.name)) {
            continue;
        }
        const html = fs.readFileSync(
            path.join(ROOT, entry.name, 'index.html'),
            'utf8'
        );
        const title = extractTitle(html) || entry.name;
        apps.push({ id: entry.name, title, path: entry.name + '/index.html' });
    }
    apps.sort((a, b) => a.id.localeCompare(b.id));
    return apps;
};

const isAppDir = (name) => {
    if (EXCLUDE_DIRS.includes(name)) {
        return false;
    }
    return fs.existsSync(path.join(ROOT, name, 'index.html'));
};

const extractTitle = (html) => {
    const match = html.match(/<title>\s*(.*?)\s*<\/title>/i);
    return match ? match[1] : '';
};

build();
