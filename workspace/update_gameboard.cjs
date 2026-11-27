const fs = require('fs');

let content = fs.readFileSync('src/GameBoard.tsx', 'utf8');

// 1. Add Momentum State & Logic
content = content.replace(
  'const [comboCount, setComboCount] = useState<number>(0);',
  `const [comboCount, setComboCount] = useState<number>(0);
    const [momentum, setMomentum] = useState<number>(0); // 0 to 100
    const [lastActionTime, setLastActionTime] = useState<number>(Date.now());`
);

// Add Momentum Drain
content = content.replace(
  '    // Pause & Session state',
  `    // Momentum Drain
    useEffect(() => {
        if (isPaused || isGameOver || score === 0) return;
        const interval = setInterval(() => {
            const now = Date.now();
            if (now - lastActionTime > 3000) { // Start draining after 3s of inactivity
                setMomentum(prev => Math.max(0, prev - 2));
            }
        }, 1000);
        return () => clearInterval(interval);
    }, [isPaused, isGameOver, lastActionTime, score]);

    // Pause & Session state`
);

// Enhance getRankTier with correct tiers
content = content.replace(
  `        if (s >= 500000) return { name: "MYTHIC", color: "text-red-500", glow: "shadow-[0_0_15px_rgba(239,68,68,0.8)]", bg: "bg-red-500/10" };
        if (s >= 200000) return { name: "LEGEND", color: "text-yellow-400", glow: "shadow-[0_0_15px_rgba(250,204,21,0.8)]", bg: "bg-yellow-400/10" };
        if (s >= 100000) return { name: "MASTER", color: "text-purple-400", glow: "shadow-[0_0_15px_rgba(192,132,252,0.8)]", bg: "bg-purple-400/10" };
        if (s >= 60000) return { name: "DIAMOND", color: "text-cyan-400", glow: "shadow-[0_0_15px_rgba(34,211,238,0.8)]", bg: "bg-cyan-400/10" };
        if (s >= 30000) return { name: "PLATINUM", color: "text-emerald-400", glow: "shadow-[0_0_15px_rgba(52,211,153,0.8)]", bg: "bg-emerald-400/10" };
        if (s >= 15000) return { name: "GOLD", color: "text-amber-400", glow: "shadow-[0_0_10px_rgba(251,191,36,0.6)]", bg: "bg-amber-400/10" };
        if (s >= 5000) return { name: "SILVER", color: "text-slate-300", glow: "shadow-[0_0_10px_rgba(203,213,225,0.6)]", bg: "bg-slate-300/10" };
        return { name: "BRONZE", color: "text-orange-700", glow: "shadow-none", bg: "bg-orange-900/20" };`,
  `        if (s >= 500000) return { name: "LEGEND", color: "text-red-500", glow: "shadow-[0_0_15px_rgba(239,68,68,0.8)]", bg: "bg-red-500/10" };
        if (s >= 200000) return { name: "MASTER", color: "text-yellow-400", glow: "shadow-[0_0_15px_rgba(250,204,21,0.8)]", bg: "bg-yellow-400/10" };
        if (s >= 100000) return { name: "DIAMOND", color: "text-cyan-400", glow: "shadow-[0_0_15px_rgba(34,211,238,0.8)]", bg: "bg-cyan-400/10" };
        if (s >= 60000) return { name: "PLATINUM", color: "text-emerald-400", glow: "shadow-[0_0_15px_rgba(52,211,153,0.8)]", bg: "bg-emerald-400/10" };
        if (s >= 30000) return { name: "GOLD", color: "text-amber-400", glow: "shadow-[0_0_10px_rgba(251,191,36,0.6)]", bg: "bg-amber-400/10" };
        if (s >= 10000) return { name: "SILVER", color: "text-slate-300", glow: "shadow-[0_0_10px_rgba(203,213,225,0.6)]", bg: "bg-slate-300/10" };
        return { name: "BRONZE", color: "text-orange-700", glow: "shadow-none", bg: "bg-orange-900/20" };`
);

// Update Momentum on placement
content = content.replace(
  'const { grid: finalGrid, clearedRows, clearedCols } = checkLines(newGrid);',
  `const { grid: finalGrid, clearedRows, clearedCols } = checkLines(newGrid);
                        
                        // Momentum Update
                        setLastActionTime(Date.now());
                        let momentumGained = 5; // Base gain
                        if (clearedRows.length > 0 || clearedCols.length > 0) momentumGained += 15;
                        setMomentum(prev => Math.min(100, prev + momentumGained));`
);

// Apply momentum bonus
content = content.replace(
  '                            let survivalBonus = Math.floor(turnsPlayed / 10) * 10;',
  `                            let survivalBonus = Math.floor(turnsPlayed / 10) * 10;
                            let momentumBonus = Math.floor(clearPoints * (momentum / 100)); // up to 100% bonus`
);

content = content.replace(
  '                            pointsEarned = clearPoints + placementPoints + riskBonus + precisionBonus + survivalBonus;',
  '                            pointsEarned = clearPoints + placementPoints + riskBonus + precisionBonus + survivalBonus + momentumBonus;'
);

content = content.replace(
  '                            if (precisionBonus > 0 && !isPerfect) {\n                                msg += "\\nPRECISION!";\n                            }',
  `                            if (precisionBonus > 0 && !isPerfect) {
                                msg += "\\nPRECISION!";
                            }
                            if (momentum >= 80) {
                                msg += "\\nMOMENTUM BONUS!";
                                clr = "text-emerald-400";
                            }`
);

// Add Momentum UI
content = content.replace(
  `                            {/* Rank Progress Bar */}
                            <div className="w-[120%] h-1 bg-white/10 rounded-full mt-2 overflow-hidden relative">
                                <div className="absolute inset-y-0 left-0 bg-gradient-to-r from-nx-cyan to-blue-500 rounded-full transition-all duration-1000" style={{ width: \`\${(score % 1000) / 10}%\` }} />
                            </div>`,
  `                            {/* Momentum Progress Bar */}
                            <div className="w-[120%] flex flex-col gap-1 mt-2 relative">
                                <div className="flex justify-between w-full opacity-50">
                                    <span className="text-[8px] font-black uppercase tracking-widest text-emerald-400 flex flex-row items-center gap-1"><Zap className="w-2.5 h-2.5" /> MOMENTUM</span>
                                    <span className="text-[8px] font-bold text-white">{momentum}%</span>
                                </div>
                                <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden relative shadow-inner">
                                    <div className={cn("absolute inset-y-0 left-0 rounded-full transition-all duration-500", momentum >= 80 ? 'bg-gradient-to-r from-emerald-400 to-green-300' : 'bg-gradient-to-r from-emerald-600 to-emerald-400')} style={{ width: \`\${momentum}%\` }} />
                                </div>
                            </div>`
);


// Save/Load enhancements
content = content.replace(
  '                setStats(data.stats);',
  `                setStats(data.stats);
                if(data.momentum) setMomentum(data.momentum);`
);

content = content.replace(
  '                multiplier,',
  `                multiplier,
                momentum,`
);

fs.writeFileSync('src/GameBoard.tsx', content);
console.log('Done GameBoard modifications.');
