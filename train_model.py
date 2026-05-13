import os
import argparse
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, classification_report
import joblib

from dataset_loader import load_dataset

def main():
    parser = argparse.ArgumentParser(description="Train lightweight respiratory sound model.")
    parser.add_argument('--dataset_path', type=str, default='YOUR_DATASET_PATH',
                        help='Path to the directory containing .wav and .txt files.')
    parser.add_argument('--max_files', type=int, default=None,
                        help='Maximum number of files to process (useful for quick testing/subset training).')
    
    args = parser.parse_args()
    
    if args.dataset_path == 'YOUR_DATASET_PATH' or not os.path.exists(args.dataset_path):
        print("Please provide a valid dataset path by changing YOUR_DATASET_PATH or using --dataset_path")
        return

    print("--- Starting Model Training Pipeline ---")
    
    # 1. Load Data
    X, y = load_dataset(args.dataset_path, max_files=args.max_files)
    
    if len(X) == 0:
        print("Failed to load any valid data. Exiting.")
        return
        
    print(f"Loaded {len(X)} samples.")
    
    # 2. Split Data
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)
    print(f"Train set size: {len(X_train)}")
    print(f"Test set size: {len(X_test)}")
    
    # 3. Train Model
    print("Training lightweight RandomForestClassifier...")
    # RandomForest is fast and CPU-friendly
    clf = RandomForestClassifier(n_estimators=100, max_depth=10, random_state=42, n_jobs=-1)
    clf.fit(X_train, y_train)
    
    # 4. Evaluate Model
    y_pred = clf.predict(X_test)
    accuracy = accuracy_score(y_test, y_pred)
    print(f"\nModel Accuracy: {accuracy * 100:.2f}%")
    print("Classification Report:")
    print(classification_report(y_test, y_pred, zero_division=0))
    
    # 5. Save Model
    save_dir = 'saved_model'
    if not os.path.exists(save_dir):
        os.makedirs(save_dir)
        
    model_path = os.path.join(save_dir, 'rf_model.joblib')
    joblib.dump(clf, model_path)
    
    # Save a reference to the classes
    classes_path = os.path.join(save_dir, 'classes.joblib')
    joblib.dump(clf.classes_, classes_path)
    
    print(f"\nModel successfully saved to {save_dir}/")
    print("Integration ready. Run your Flask app.")

if __name__ == '__main__':
    main()
