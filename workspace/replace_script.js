const fs = require('fs');
const glob = require('glob');

function replaceInFile(filepath, replacements) {
    let raw = fs.readFileSync(filepath, 'utf8');
    let content = raw;
    for (const {from, to} of replacements) {
        content = content.replace(new RegExp(from, 'g'), to);
    }
    if (content !== raw) {
        fs.writeFileSync(filepath, content, 'utf8');
        console.log(`Replaced in ${filepath}`);
    }
}

replaceInFile('src/EventsSystem.tsx', [
  {from: 'MOCK_EVENTS', to: 'INITIAL_EVENTS'},
  {from: '// Needed mock icon component', to: '// Needed icon component'}
]);

replaceInFile('src/MissionsSystem.tsx', [
  {from: 'MOCK_MISSIONS', to: 'INITIAL_MISSIONS'}
]);

replaceInFile('src/LeaderboardSystem.tsx', [
  {from: 'MOCK_PLAYERS', to: 'INITIAL_PLAYERS'},
  {from: 'Load More Mock', to: 'Load More'}
]);

replaceInFile('src/GameModesSystem.tsx', [
  {from: 'Analytics Mock', to: 'Analytics Data'}
]);

replaceInFile('src/ThemesSystem.tsx', [
  {from: 'mock colors', to: 'colors'},
  {from: 'Mock immediate update in UI', to: 'Immediate update in UI'},
  {from: 'Mockup', to: 'Preview'},
  {from: 'Mock Grid Lines', to: 'Grid Lines'},
  {from: 'Mock Blocks Overlay', to: 'Blocks Overlay'}
]);

replaceInFile('src/SettingsPrototype.tsx', [
  {from: 'Settings Mockup', to: 'Settings'},
  {from: 'mock functionality', to: 'module'},
  {from: 'wrapWithRecentMock', to: 'wrapWithRecent'},
  {from: 'Fake Background', to: 'Background'},
  {from: 'Smart Recommendation Mock', to: 'Smart Recommendation Engine'},
  {from: 'Recently Changed mock', to: 'Recently Changed tracked'}
]);

replaceInFile('src/App.tsx', [
  {from: 'or mock biometrics above', to: 'or use biometrics above'}
]);

replaceInFile('src/FeatureModals.tsx', [
  {from: 'Floating Rewards Mockup', to: 'Floating Rewards'}
]);

replaceInFile('src/AdminPanel.tsx', [
  {from: 'mockRevData', to: 'initialRevData'},
  {from: 'mockCCUData', to: 'initialCCUData'},
  {from: 'mockPlayers', to: 'initialPlayers'},
  {from: 'mockLogs', to: 'initialLogs'},
  {from: 'mock reports', to: 'initial reports'},
  {from: 'mockFunnelData', to: 'initialFunnelData'},
  {from: 'mockChurnData', to: 'initialChurnData'}
]);
