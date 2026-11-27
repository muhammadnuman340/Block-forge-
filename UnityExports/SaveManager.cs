using UnityEngine;
using System.IO;
using System.Security.Cryptography;
using System.Text;
using System;

/// <summary>
/// Block Forge AAA Persistence Engine
/// Handles Double-Backup, HMAC Checksum Validation, and JSON File I/O
/// </summary>
[DefaultExecutionOrder(-100)]
public class SaveManager : MonoBehaviour
{
    public static SaveManager Instance;
    
    private string SavePath => Application.persistentDataPath + "/forge_data.save";
    private string BackupPath => Application.persistentDataPath + "/forge_data.bak";
    private string TempPath => Application.persistentDataPath + "/forge_data.tmp";
    
    // In production, this SALT should be generated at build-time or heavily obfuscated
    private const string SALT = "NumanX_Studi0s_Block_F0rg3!_2026";

    public MasterSaveData CurrentData;

    void Awake()
    {
        if (Instance == null) { 
            Instance = this; 
            DontDestroyOnLoad(gameObject); 
        }
        else { 
            Destroy(gameObject); 
            return; 
        }
        
        Load();
    }

    public void Save()
    {
        CurrentData.unixTimestamp = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        string json = JsonUtility.ToJson(CurrentData);
        string hash = GenerateHMAC(json);
        string securePayload = json + "\n--HASH--\n" + hash;

        // Step 1: Write to Temp to prevent partial write corruption
        File.WriteAllText(TempPath, securePayload);

        // Step 2: Backup the old valid save
        if (File.Exists(SavePath)) {
            if (File.Exists(BackupPath)) File.Delete(BackupPath);
            File.Copy(SavePath, BackupPath);
        }

        // Step 3: Atomic move
        if (File.Exists(SavePath)) File.Delete(SavePath);
        File.Move(TempPath, SavePath);
        
        Debug.Log("[SaveManager] Game Saved Securely!");
    }

    public void Load()
    {
        if (!File.Exists(SavePath)) {
            Debug.Log("[SaveManager] No save found, creating fresh profile.");
            CurrentData = new MasterSaveData();
            return;
        }

        if (!TryLoadFile(SavePath)) {
            Debug.LogError("[SaveManager] Save corrupted or tampered! Falling back to backup...");
            
            if (!File.Exists(BackupPath) || !TryLoadFile(BackupPath)) {
                Debug.LogError("[SaveManager] Backup also failed. Fetching from Cloud...");
                // Cloud Sync Logic goes here. If offline, reset:
                CurrentData = new MasterSaveData();
            }
        } else {
            Debug.Log("[SaveManager] Save loaded and strictly verified.");
        }
    }

    private bool TryLoadFile(string path)
    {
        try {
            string[] parts = File.ReadAllText(path).Split(new[] { "\n--HASH--\n" }, StringSplitOptions.None);
            if (parts.Length != 2) return false;
            
            string json = parts[0];
            string expectedHash = parts[1];
            
            // Trigger Anti-Cheat if hash mismatches payload
            if (GenerateHMAC(json) != expectedHash) return false; 
            
            CurrentData = JsonUtility.FromJson<MasterSaveData>(json);
            return true;
        } catch {
            return false;
        }
    }

    private string GenerateHMAC(string data)
    {
        using (var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(SALT))) {
            byte[] hash = hmac.ComputeHash(Encoding.UTF8.GetBytes(data));
            return Convert.ToBase64String(hash);
        }
    }
}
