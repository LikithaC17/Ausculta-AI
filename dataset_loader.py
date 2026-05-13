import os
import glob
import numpy as np
import librosa
import warnings

# Ignore librosa warnings for corrupted or silent files
warnings.filterwarnings('ignore', category=UserWarning)

def extract_features(file_path):
    """
    Extracts lightweight acoustic features from a .wav file:
    - MFCCs (mean and variance)
    - Spectral Centroid (mean and variance)
    - Zero Crossing Rate (mean)
    """
    try:
        # Load audio with librosa (resampled to 16kHz for speed & consistency)
        y, sr = librosa.load(file_path, sr=16000, duration=10.0) # max 10s for speed
        
        # If file is empty or corrupted
        if len(y) == 0:
            return None
            
        # Extract features
        mfccs = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=13)
        mfccs_mean = np.mean(mfccs, axis=1)
        mfccs_var = np.var(mfccs, axis=1)
        
        cent = librosa.feature.spectral_centroid(y=y, sr=sr)
        cent_mean = np.mean(cent)
        cent_var = np.var(cent)
        
        zcr = librosa.feature.zero_crossing_rate(y)
        zcr_mean = np.mean(zcr)
        
        # Combine into a single 1D feature array
        features = np.hstack([mfccs_mean, mfccs_var, cent_mean, cent_var, zcr_mean])
        return features
        
    except Exception as e:
        print(f"Error processing {file_path}: {str(e)}")
        return None

def infer_label(file_path):
    """
    Attempts to read label from corresponding .txt file, 
    otherwise infers from filename.
    """
    # 1. Try to read .txt annotation
    txt_path = file_path.rsplit('.', 1)[0] + '.txt'
    if os.path.exists(txt_path):
        try:
            with open(txt_path, 'r') as f:
                content = f.read().strip().lower()
                # Basic parsing: assumes the text contains the keyword
                if 'wheez' in content: return 'Wheezing'
                if 'crackle' in content: return 'Crackles'
                if 'abnormal' in content: return 'Abnormal'
                if 'normal' in content: return 'Normal'
        except Exception:
            pass # fallback to filename

    # 2. Fallback to filename
    file_name = os.path.basename(file_path).lower()
    if 'wheez' in file_name: return 'Wheezing'
    if 'crackle' in file_name: return 'Crackles'
    if 'abnormal' in file_name: return 'Abnormal'
    if 'normal' in file_name: return 'Normal'
    
    return 'Unknown'

def load_dataset(dataset_path, max_files=None):
    """
    Scans the dataset directory for .wav files, extracts features and labels.
    """
    print(f"Scanning directory: {dataset_path}")
    wav_files = glob.glob(os.path.join(dataset_path, '**', '*.wav'), recursive=True)
    
    if not wav_files:
        print("No .wav files found in the dataset path.")
        return np.array([]), np.array([])
        
    print(f"Found {len(wav_files)} .wav files.")
    
    if max_files and len(wav_files) > max_files:
        print(f"Limiting to {max_files} files for faster training...")
        wav_files = wav_files[:max_files]
        
    X = []
    y = []
    
    valid_classes = ['Normal', 'Wheezing', 'Crackles', 'Abnormal']
    
    for i, file_path in enumerate(wav_files):
        if i > 0 and i % 50 == 0:
            print(f"Processed {i}/{len(wav_files)} files...")
            
        label = infer_label(file_path)
        if label not in valid_classes:
            continue
            
        features = extract_features(file_path)
        if features is not None:
            X.append(features)
            y.append(label)
            
    return np.array(X), np.array(y)
