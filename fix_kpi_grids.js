const fs = require('fs');
const path = require('path');


// We will use standard Node.js to find all CSS files
const baseDir = path.join(__dirname, 'frontend/pianobeauty-web/src');

function walkSync(dir, filelist = []) {
  fs.readdirSync(dir).forEach(file => {
    const dirFile = path.join(dir, file);
    if (fs.statSync(dirFile).isDirectory()) {
      filelist = walkSync(dirFile, filelist);
    } else {
      if (file.endsWith('.css')) filelist.push(dirFile);
    }
  });
  return filelist;
}

const cssFiles = walkSync(baseDir);

cssFiles.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  let changed = false;

  // Replace grid with horizontal scroll for kpi/stat grids
  const gridClasses = ['.im-kpi-grid', '.sbm-kpi-grid', '.wl-kpi-grid', '.stocktake-stat-grid', '.dashboard-stat-grid'];
  
  gridClasses.forEach(cls => {
    // Basic substitution for the main container
    const regex = new RegExp(`\\${cls}\\s*\\{[^}]*\\}`, 'g');
    content = content.replace(regex, (match) => {
      changed = true;
      // Extract properties except display and grid-template-columns
      let newMatch = match.replace(/display:\s*grid;/g, 'display: flex;');
      newMatch = newMatch.replace(/grid-template-columns:[^;]+;/g, 'overflow-x: auto; flex-wrap: nowrap; scroll-snap-type: x mandatory; padding-bottom: 8px;');
      return newMatch;
    });

    // We also need to remove any media query overrides for these grids
    const mediaRegex = new RegExp(`@media[^\\{]+\\{[^\\}]*\\${cls}\\s*\\{[^\\}]+\\}[^\\}]*\\}`, 'g');
    content = content.replace(mediaRegex, (match) => {
      // Just remove the grid overrides inside the media query
      changed = true;
      return match.replace(new RegExp(`\\${cls}\\s*\\{[^\\}]+\\}`, 'g'), '');
    });
  });
  
  // Also, for the children of these containers, we need to ensure they shrink or have min-width
  const childClasses = ['.im-kpi-card', '.sbm-kpi-card', '.wl-kpi-card', '.stocktake-stat-card', '.dashboard-stat-card'];
  childClasses.forEach(cls => {
    const regex = new RegExp(`\\${cls}\\s*\\{`, 'g');
    if (regex.test(content)) {
        content = content.replace(regex, `${cls} { flex: 0 0 auto; min-width: 220px; scroll-snap-align: start; `);
        changed = true;
    }
  });

  if (changed) {
    fs.writeFileSync(file, content, 'utf8');
  }
});
console.log('Fixed KPI Grids');


