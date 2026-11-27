using System;

[Serializable]
public class MasterSaveData 
{
    public string deviceId;
    public long unixTimestamp;
    public EconomyData economy;
    public GameplayData progression;
    public PreferencesData settings;

    public MasterSaveData() {
        economy = new EconomyData();
        progression = new GameplayData();
        settings = new PreferencesData();
    }
}

[Serializable]
public class EconomyData {
    // Hidden mathematically to prevent GameGuardian / memory scanners
    public ObscuredInt coins = new ObscuredInt(0); 
    public bool adsRemoved = false;
}

[Serializable]
public class GameplayData {
    public int bestScore = 0;
    public int linesCleared = 0;
    public int hammersUsed = 0;
}

[Serializable]
public class PreferencesData {
    public bool hapticsEnabled = true;
    public bool audioEnabled = true;
    public bool colorblindMode = false;
}
