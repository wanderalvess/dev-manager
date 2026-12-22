import { useSyncExternalStore } from 'react';
import { getRecordingPreferences, subscribeRecordingPreferences } from '../../utils/recordingPreferences';

/** Pasta e qualidade das gravações, sincronizadas entre as telas que gravam. */
export const useRecordingPreferences = () => useSyncExternalStore(subscribeRecordingPreferences, getRecordingPreferences);
