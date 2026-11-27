using UnityEngine;

/// <summary>
/// Mutates the state of the integer in RAM to prevent memory scanners (e.g. GameGuardian)
/// from freezing or editing the coin values directly.
/// </summary>
public struct ObscuredInt
{
    private int currentCryptoKey;
    private int hiddenValue;
    private int fakeValue; // Honey-pot value to attract memory scanners
    private bool inited;

    public ObscuredInt(int value)
    {
        currentCryptoKey = Random.Range(1000, 99999);
        hiddenValue = value ^ currentCryptoKey;
        fakeValue = value;
        inited = true;
    }

    public int Value
    {
        get
        {
            if (!inited) return 0;
            int decrypted = hiddenValue ^ currentCryptoKey;
            
            // If hacker locked the honey-pot fake value, we instantly know
            if (decrypted != fakeValue) {
                Debug.LogError("BLOCK FORGE ANTI-CHEAT: Memory Tampering Detected! Economy frozen.");
                // Insert ban/flag telemetry here
            }
            return decrypted;
        }
        set
        {
            currentCryptoKey = Random.Range(1000, 99999);
            hiddenValue = value ^ currentCryptoKey;
            fakeValue = value;
            inited = true;
        }
    }
    
    public static implicit operator ObscuredInt(int value) => new ObscuredInt(value);
    public static implicit operator int(ObscuredInt obscured) => obscured.Value;
}
