from flask import Flask, request, jsonify, render_template
import os
from werkzeug.utils import secure_filename
from model.classifier import analyze_audio
from history.store import get_history, save_record, delete_record, init_db

app = Flask(__name__)
app.config['UPLOAD_FOLDER'] = 'uploads'
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16 MB max

def allowed_file(filename):
    return True  # Accept all audio formats

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/analyze', methods=['POST'])
def analyze():
    if 'audio' not in request.files:
        return jsonify({'error': 'No file part'}), 400
    
    file = request.files['audio']
    if file.filename == '':
        return jsonify({'error': 'No selected file'}), 400
        
    if file and allowed_file(file.filename):
        filename = secure_filename(file.filename)
        
        if not os.path.exists(app.config['UPLOAD_FOLDER']):
            os.makedirs(app.config['UPLOAD_FOLDER'])
            
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        file.save(filepath)
        
        # Get extra data
        symptoms_str = request.form.get('symptoms', '')
        symptoms = [s.strip() for s in symptoms_str.split(',')] if symptoms_str else []
        body_area = request.form.get('body_area', 'Unknown')
        
        # Analyze audio
        try:
            result = analyze_audio(filepath, symptoms, body_area)
            # Save to history
            save_record(filename, result, body_area, symptoms)
            
            # Clean up the file
            if os.path.exists(filepath):
                os.remove(filepath)
                
            return jsonify(result), 200
        except Exception as e:
            return jsonify({'error': str(e)}), 500
            
    return jsonify({'error': 'No file provided or upload failed'}), 400

@app.route('/history', methods=['GET'])
def history():
    records = get_history()
    return jsonify({'history': records}), 200

@app.route('/history/<record_id>', methods=['DELETE'])
def delete_history_record(record_id):
    """Delete a single history record by its UUID. All other records persist."""
    removed = delete_record(record_id)
    if removed:
        return jsonify({'success': True, 'deleted_id': record_id}), 200
    return jsonify({'error': 'Record not found'}), 404

if __name__ == '__main__':
    init_db()
    if not os.path.exists('uploads'):
        os.makedirs('uploads')
    app.run(debug=True, port=5000)
