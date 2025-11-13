export enum VoiceOption {
  Kore = 'kore',
  Puck = 'puck',
  Charon = 'charon',
  Fenrir = 'fenrir',
  Zephyr = 'zephyr',
  Despina = 'despina',
  Orus = 'orus',
  Rasalgethi = 'rasalgethi',
  Umbriel = 'umbriel',
  Leda = 'leda',
  Erinome = 'erinome',
  Achernar = 'achernar',
  Encecladus = 'enceladus',
  // The API error indicates 'iapetus' is the correct name, not 'Lapetus'.
  Iapetus = 'iapetus',
  Achird = 'achird',
  Algenib = 'algenib',
}

// We now export an array of objects to keep both a display-friendly name and the API value.
export const voiceOptions: { displayName: string; value: VoiceOption }[] = 
  Object.entries(VoiceOption).map(([key, value]) => ({
    displayName: key,
    value: value,
  }));