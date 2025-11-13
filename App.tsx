import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { generateSpeech, GeneratedSpeech } from './services/geminiService';
import { VoiceOption, voiceOptions } from './types';
import Spinner from './components/Spinner';

declare var JSZip: any;

const App: React.FC = () => {
  const [text, setText] = useState<string>('Джо: Привет, как дела? (спрашивает с улыбкой)\nДжейн: Все хорошо, спасибо! А у тебя?\nБоб: (зевая) Я тоже в порядке!');
  const [characterVoices, setCharacterVoices] = useState<Record<string, VoiceOption>>({});
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isZipping, setIsZipping] = useState<boolean>(false);
  const [audioResults, setAudioResults] = useState<GeneratedSpeech[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ current: number, total: number }>({ current: 0, total: 0 });


  const characters = useMemo(() => {
    const lines = text.split('\n');
    const names = new Set<string>();
    lines.forEach(line => {
        const match = line.match(/^([^:]+):/);
        if (match && match[1]) {
            names.add(match[1].trim());
        }
    });
    return Array.from(names);
  }, [text]);

  useEffect(() => {
    const newCharacterVoices = { ...characterVoices };
    let needsUpdate = false;

    // Add new characters with a default voice
    characters.forEach((char, index) => {
        if (!newCharacterVoices[char]) {
            newCharacterVoices[char] = voiceOptions[index % voiceOptions.length].value;
            needsUpdate = true;
        }
    });

    // Remove characters that are no longer in the text
    Object.keys(newCharacterVoices).forEach(char => {
        if (!characters.includes(char)) {
            delete newCharacterVoices[char];
            needsUpdate = true;
        }
    });

    if (needsUpdate) {
        setCharacterVoices(newCharacterVoices);
    }
  }, [characters, characterVoices]);

  const handleVoiceChange = (character: string, voice: VoiceOption) => {
    setCharacterVoices(prev => ({
        ...prev,
        [character]: voice,
    }));
  };

  const handleSynthesize = useCallback(async () => {
    if (!text.trim() || characters.length === 0) {
      setError('Пожалуйста, введите текст в формате "Имя: реплика".');
      return;
    }

    setIsLoading(true);
    setAudioResults(null);
    setError(null);
    setProgress({ current: 0, total: 0 });

    try {
      const onProgressCallback = (current: number, total: number) => {
        setProgress({ current, total });
      };
      const generatedAudio = await generateSpeech(text, characterVoices, onProgressCallback);
      setAudioResults(generatedAudio);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Произошла неизвестная ошибка.');
    } finally {
      setIsLoading(false);
    }
  }, [text, characterVoices, characters]);

  const handleDownload = (audioSrc: string, filename: string) => {
    if (audioSrc) {
      const link = document.createElement('a');
      link.href = audioSrc;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const handleDownloadAll = async () => {
    if (!audioResults || audioResults.length === 0) return;

    setIsZipping(true);
    setError(null);
    try {
      if (typeof JSZip === 'undefined') {
        setError("Библиотека для создания ZIP-архива не загружена.");
        return;
      }
      const zip = new JSZip();

      audioResults.forEach((result, index) => {
        const filename = `${index + 1}_${result.character.replace(/\s+/g, '_')}.wav`;
        const base64Data = result.audioSrc.split(',')[1];
        zip.file(filename, base64Data, { base64: true });
      });

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(zipBlob);
      link.download = 'dialogue_audio.zip';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(link.href);
    } catch (e) {
      console.error("Не удалось создать ZIP-файл", e);
      setError("Не удалось создать ZIP-файл.");
    } finally {
      setIsZipping(false);
    }
  };


  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl mx-auto">
        <div className="bg-gray-800 rounded-2xl shadow-2xl p-6 sm:p-8 space-y-8 transform hover:scale-[1.01] transition-transform duration-300">
          
          <div className="text-center">
            <h1 className="text-4xl font-bold text-indigo-400">Текст в Речь</h1>
            <p className="text-gray-400 mt-2">На базе Gemini API для диалогов</p>
          </div>

          <div className="space-y-4">
            <label htmlFor="text-input" className="block text-sm font-medium text-gray-300">
              Введите диалог (каждая реплика с новой строки)
            </label>
            <textarea
              id="text-input"
              rows={6}
              className="w-full p-4 bg-gray-700 border border-gray-600 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors"
              placeholder="Имя персонажа: Текст..."
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </div>

          {characters.length > 0 && (
            <div className="space-y-4 p-4 bg-gray-900/50 rounded-lg">
              <h3 className="text-lg font-medium text-gray-300">Голоса персонажей</h3>
              <div className="space-y-3">
                {characters.map(char => (
                  <div key={char} className="flex items-center justify-between gap-4">
                    <label htmlFor={`voice-select-${char}`} className="text-gray-300 font-medium truncate">
                      {char}
                    </label>
                    <select
                      id={`voice-select-${char}`}
                      className="w-full max-w-[10rem] p-2 bg-gray-700 border border-gray-600 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors appearance-none"
                      value={characterVoices[char] || ''}
                      onChange={(e) => handleVoiceChange(char, e.target.value as VoiceOption)}
                      style={{
                        backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%239ca3af' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e")`,
                        backgroundPosition: 'right 0.5rem center',
                        backgroundRepeat: 'no-repeat',
                        backgroundSize: '1.2em 1.2em',
                        paddingRight: '2.5rem',
                      }}
                    >
                      {voiceOptions.map((voice) => (
                        <option key={voice.displayName} value={voice.value}>{voice.displayName}</option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}
          
          <div className="pt-4">
            <button
              onClick={handleSynthesize}
              disabled={isLoading || !text.trim() || characters.length === 0}
              className="w-full flex justify-center items-center py-3 px-6 border border-transparent rounded-lg shadow-sm text-lg font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-500 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-800 focus:ring-indigo-500 transition-all duration-300"
            >
              {isLoading ? `Генерация... (${progress.current}/${progress.total})` : 'Озвучить'}
            </button>
            {isLoading && (
              <div className="mt-4 space-y-2">
                <p className="text-center text-sm text-gray-400">Обработка реплик...</p>
                <div className="w-full bg-gray-700 rounded-full h-2.5">
                  <div
                    className="bg-indigo-500 h-2.5 rounded-full transition-all duration-300 ease-linear"
                    style={{ width: `${progress.total > 0 ? (progress.current / progress.total) * 100 : 0}%` }}
                  ></div>
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="bg-red-900/50 text-red-300 p-4 rounded-lg text-center">
              <p><strong>Ошибка:</strong> {error}</p>
            </div>
          )}

          {audioResults && audioResults.length > 0 && (
            <div className="mt-8 space-y-4">
               <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold text-gray-300">Результаты</h3>
                <button
                  onClick={handleDownloadAll}
                  disabled={isZipping}
                  className="flex items-center gap-2 py-2 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-green-600 hover:bg-green-700 disabled:bg-gray-500 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-800 focus:ring-green-500 transition-all duration-300"
                >
                  {isZipping ? (
                    <>
                      <Spinner />
                      <span>Архивация...</span>
                    </>
                  ) : (
                    <>
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                        <path d="M10 2a1 1 0 00-1 1v1a1 1 0 002 0V3a1 1 0 00-1-1z" />
                        <path fillRule="evenodd" d="M3 6a2 2 0 012-2h10a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V6zm3 1a1 1 0 00-1 1v2a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                        <path d="M10 12a1 1 0 00-1 1v1a1 1 0 102 0v-1a1 1 0 00-1-1z" />
                      </svg>
                      <span>Скачать все (.zip)</span>
                    </>
                  )}
                </button>
              </div>
              <div className="space-y-4">
                {audioResults.map((result, index) => (
                  <div key={index} className="bg-gray-700/50 p-4 rounded-lg flex flex-col sm:flex-row items-center gap-4">
                    <p className="flex-1 text-gray-300 text-center sm:text-left">
                      <strong className="text-indigo-400">{result.character}:</strong> {result.dialogue}
                    </p>
                    <div className="flex items-center gap-3 w-full sm:w-auto">
                      <audio controls src={result.audioSrc} className="w-full sm:w-48 h-10">
                        Ваш браузер не поддерживает элемент аудио.
                      </audio>
                      <button
                        onClick={() => handleDownload(result.audioSrc, `${index + 1}_${result.character.replace(/\s+/g, '_')}.wav`)}
                        title="Скачать .wav файл"
                        className="p-2 bg-green-600 hover:bg-green-700 rounded-full text-white focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-800 focus:ring-green-500 transition-all duration-300"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zM6.293 9.707a1 1 0 011.414 0L9 11.001V3a1 1 0 112 0v8.001l1.293-1.294a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" />
                        </svg>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default App;
