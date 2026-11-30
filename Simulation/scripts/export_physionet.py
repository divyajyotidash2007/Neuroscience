import os
import json
import mne
import numpy as np

CHANNELS_TO_EXTRACT = {
    'C3..': 'C3',
    'Cz..': 'Cz',
    'C4..': 'C4',
    'Fc3.': 'FC3',
    'Fcz.': 'FCz',
    'Fc4.': 'FC4',
    'Cp3.': 'CP3',
    'Cp4.': 'CP4',
    'O1..': 'O1',
    'O2..': 'O2',
}

RUNS = {
    'R05': '../physionet.org/files/eegmmidb/1.0.0/S011/S011R05.edf',
    'R08': '../physionet.org/files/eegmmidb/1.0.0/S011/S011R08.edf',
    'R12': '../physionet.org/files/eegmmidb/1.0.0/S011/S011R12.edf',
}

out_dir = './public/datasets'
os.makedirs(out_dir, exist_ok=True)

for run_key, edf_path in RUNS.items():
    if not os.path.exists(edf_path):
        print(f"Warning: {edf_path} does not exist.")
        continue

    print(f"Processing {run_key} from {edf_path}...")
    raw = mne.io.read_raw_edf(edf_path, preload=True, verbose=False)
    
    # Filter channel mapping
    avail_chs = [ch for ch in raw.ch_names if ch in CHANNELS_TO_EXTRACT]
    raw.pick_channels(avail_chs)
    raw.rename_channels({ch: CHANNELS_TO_EXTRACT[ch] for ch in avail_chs})
    
    # Downsample from 160Hz to 80Hz for lightweight browser streaming and instant load
    raw.resample(80.0, verbose=False)
    
    sfreq = int(raw.info['sfreq'])
    duration = float(raw.times[-1])
    times = raw.times.tolist()
    
    signals = {}
    data = raw.get_data() * 1e6 # convert Volts to microvolts (uV)
    for i, ch_name in enumerate(raw.ch_names):
        # Round to 2 decimal places to minimize JSON size
        signals[ch_name] = np.round(data[i], 2).tolist()
        
    annotations = []
    for annot in raw.annotations:
        desc = str(annot['description']).strip()
        label = "Rest / Baseline"
        if desc == 'T1':
            label = "Left Fist Imagery (L-ARM Active)"
        elif desc == 'T2':
            label = "Right Fist Imagery (R-ARM Active)"
            
        annotations.append({
            'onset': round(float(annot['onset']), 2),
            'duration': round(float(annot['duration']), 2),
            'description': desc,
            'label': label,
        })
        
    out_obj = {
        'runId': run_key,
        'subject': 'S011',
        'dataset': 'PhysioNet EEGMMIDB Motor Movement/Imagery',
        'sampleRate': sfreq,
        'durationSeconds': round(duration, 2),
        'channels': raw.ch_names,
        'signals': signals,
        'annotations': annotations,
    }
    
    out_path = os.path.join(out_dir, f'physionet_{run_key}.json')
    with open(out_path, 'w') as f:
        json.dump(out_obj, f)
        
    print(f"Saved {out_path} ({len(raw.ch_names)} channels, {len(annotations)} annotations, {round(duration, 1)}s)")

print("Done exporting PhysioNet datasets.")
