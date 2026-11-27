import fs from "fs";

const content = fs.readFileSync("src/AdminPanel.tsx", "utf-8");
const newTabContent = fs.readFileSync("security_tab.tsx", "utf-8");

// The regex will find 'function SecurityTab( ... ) { ... }' all the way until 'function ContentTab( ... ) {'
const pattern = /function SecurityTab\(\{ onMsg \}: \{ onMsg: \(t: string\) => void \}\) \{[\s\S]*?^function ContentTab\(\{ onMsg \}/m;

if (!pattern.test(content)) {
    console.error("Could not find the SecurityTab function to replace");
    process.exit(1);
}

const newContent = content.replace(pattern, newTabContent + "\nfunction ContentTab({ onMsg }");

fs.writeFileSync("src/AdminPanel.tsx", newContent);
console.log("Successfully replaced SecurityTab!");
