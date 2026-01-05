import React, { useRef, useEffect, useState, useCallback } from 'react';
import { analyzeEmotion } from './geminiService';
import { Emotion } from './types';
import { Visualizer } from './components/Visualizer';
import {
  Play,
  Pause,
  SkipForward,
  SkipBack,
  Camera,
  Music,
  Activity,
  AlertCircle,
  ExternalLink,
  RefreshCcw,
  Volume2,
  VolumeX,
  Loader2,
  WifiOff,
  Globe,
  Settings,
  Check,
  LogOut
} from 'lucide-react';

const MOOD_COLORS = {
  [Emotion.HAPPY]: '#FACC15', // Yellow
  [Emotion.SAD]: '#60A5FA',   // Blue
  [Emotion.ANGER]: '#EF4444', // Red
  [Emotion.SURPRISE]: '#A78BFA', // Purple
  [Emotion.NEUTRAL]: '#9CA3AF', // Gray
  'unknown': '#FFFFFF'
};

const MOOD_GRADIENTS = {
  [Emotion.HAPPY]: 'from-yellow-500/20 to-orange-500/20',
  [Emotion.SAD]: 'from-blue-500/20 to-cyan-500/20',
  [Emotion.ANGER]: 'from-red-500/20 to-orange-500/20',
  [Emotion.SURPRISE]: 'from-purple-500/20 to-pink-500/20',
  [Emotion.NEUTRAL]: 'from-gray-500/20 to-slate-500/20',
  'unknown': 'from-gray-900 to-black'
};

const LANGUAGES = [
  'English',
  'Tamil',
  'Telugu',
  'Malayalam',
  'Kannada',
  'Hindi'
];

export default function App() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const audioRef = useRef(null);
  
  // Audio Context Refs
  const audioContextRef = useRef(null);
  const sourceNodeRef = useRef(null);
  const analyserRef = useRef(null);

  const [streamActive, setStreamActive] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [autoMode, setAutoMode] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState('English');
  const [initialScanDone, setInitialScanDone] = useState(false);
  const [backgroundScanning, setBackgroundScanning] = useState(false);
  const scanIntervalRef = useRef(null);
  
  // Music State
  const [currentSongIndex, setCurrentSongIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMirrored, setIsMirrored] = useState(true);
  const [audioUrl, setAudioUrl] = useState(null);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [volume, setVolume] = useState(0.7);
  const [isMuted, setIsMuted] = useState(false);
  const [audioError, setAudioError] = useState(false);

  // Spotify State
  const [showSettings, setShowSettings] = useState(false);
  const [spotifyClientId, setSpotifyClientId] = useState(localStorage.getItem('spotify_client_id') || '');
  const [spotifyToken, setSpotifyToken] = useState(localStorage.getItem('spotify_access_token'));
  const [isSpotifyReady, setIsSpotifyReady] = useState(false);
  const [spotifyPlayer, setSpotifyPlayer] = useState(null);
  const [spotifyDeviceId, setSpotifyDeviceId] = useState(null);
  const [isUsingSpotify, setIsUsingSpotify] = useState(false);

  // Initialize Audio Context on user interaction
  const initAudioContext = () => {
    if (!audioContextRef.current) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        audioContextRef.current = new AudioContextClass();
        analyserRef.current = audioContextRef.current.createAnalyser();
        analyserRef.current.fftSize = 256;
        
        if (audioRef.current) {
          try {
             sourceNodeRef.current = audioContextRef.current.createMediaElementSource(audioRef.current);
             sourceNodeRef.current.connect(analyserRef.current);
             analyserRef.current.connect(audioContextRef.current.destination);
          } catch (e) {
             console.warn("MediaElementSource already connected or failed", e);
          }
        }
      }
    } else if (audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume();
    }
  };

  // --- SPOTIFY INTEGRATION ---

  // 1. Handle Token from URL on mount
  useEffect(() => {
    const hash = window.location.hash;
    if (hash && hash.includes('access_token')) {
      const token = new URLSearchParams(hash.substring(1)).get('access_token');
      if (token) {
        setSpotifyToken(token);
        localStorage.setItem('spotify_access_token', token);
        window.location.hash = '';
        setShowSettings(false);
      }
    }
  }, []);

  // 2. Load Spotify SDK
  useEffect(() => {
    if (spotifyToken && !spotifyPlayer) {
      const script = document.createElement("script");
      script.src = "https://sdk.scdn.co/spotify-player.js";
      script.async = true;
      document.body.appendChild(script);

      window.onSpotifyWebPlaybackSDKReady = () => {
        const player = new window.Spotify.Player({
          name: 'MoodMelody AI Player',
          getOAuthToken: (cb) => { cb(spotifyToken); },
          volume: 0.5
        });

        player.addListener('ready', ({ device_id }) => {
          console.log('Ready with Device ID', device_id);
          setSpotifyDeviceId(device_id);
          setIsSpotifyReady(true);
        });

        player.addListener('not_ready', ({ device_id }) => {
          console.log('Device ID has gone offline', device_id);
          setIsSpotifyReady(false);
        });

        player.addListener('authentication_error', () => {
             console.error("Spotify Auth Failed");
             setSpotifyToken(null);
             localStorage.removeItem('spotify_access_token');
             setIsSpotifyReady(false);
        });

        player.connect();
        setSpotifyPlayer(player);
      };
    }
  }, [spotifyToken]);

  const handleSpotifyLogin = () => {
    if (!spotifyClientId) {
      alert("Please enter a Client ID first.");
      return;
    }
    localStorage.setItem('spotify_client_id', spotifyClientId);
    
    const redirectUri = window.location.origin + window.location.pathname; // Dynamic redirect
    const scope = 'streaming user-read-email user-read-private user-modify-playback-state';
    
    const authUrl = `https://accounts.spotify.com/authorize?client_id=${spotifyClientId}&response_type=token&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent(scope)}`;
    
    window.location.href = authUrl;
  };

  const logoutSpotify = () => {
    setSpotifyToken(null);
    localStorage.removeItem('spotify_access_token');
    if (spotifyPlayer) spotifyPlayer.disconnect();
    setSpotifyPlayer(null);
    setIsSpotifyReady(false);
  };

  // Search and Play Track on Spotify
  const playSpotifyTrack = async (song) => {
    if (!spotifyToken || !spotifyDeviceId) return;

    setIsLoadingAudio(true);
    try {
      // Search
      const q = encodeURIComponent(`track:${song.title} artist:${song.artist}`);
      const searchRes = await fetch(`https://api.spotify.com/v1/search?q=${q}&type=track&limit=1`, {
        headers: { 'Authorization': `Bearer ${spotifyToken}` }
      });
      const searchData = await searchRes.json();
      
      if (searchData.tracks?.items?.length > 0) {
        const trackUri = searchData.tracks.items[0].uri;
        
        // Play
        await fetch(`https://api.spotify.com/v1/me/player/play?device_id=${spotifyDeviceId}`, {
          method: 'PUT',
          body: JSON.stringify({ uris: [trackUri] }),
          headers: { 'Authorization': `Bearer ${spotifyToken}` }
        });
        
        setIsUsingSpotify(true);
        setIsPlaying(true);
        setAudioError(false);
      } else {
        console.warn("Song not found on Spotify, falling back to preview");
        setIsUsingSpotify(false);
        fetchAudioPreview(song); // Fallback
      }
    } catch (e) {
      console.error("Spotify Play Error", e);
      setIsUsingSpotify(false);
      fetchAudioPreview(song); // Fallback
    } finally {
      setIsLoadingAudio(false);
    }
  };

  // --- END SPOTIFY INTEGRATION ---

  // Initialize Camera
  const startCamera = async () => {
    setError(null);
    initAudioContext(); 

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError("Camera API is not supported in this browser.");
      return;
    }

    let stream = null;
    try {
      // Mobile-optimized constraints
      const constraints = {
        video: {
          facingMode: 'user',
          width: { ideal: 1280, max: 1920 },
          height: { ideal: 720, max: 1080 },
          aspectRatio: { ideal: 16/9 }
        },
        audio: false
      };

      try {
        console.log('Requesting camera with constraints:', constraints);
        stream = await navigator.mediaDevices.getUserMedia(constraints);
      } catch (e) {
        console.warn("Ideal constraints failed, trying basic:", e);
        // Fallback to basic constraints
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
          audio: false
        });
      }

      if (videoRef.current && stream) {
        videoRef.current.srcObject = stream;
        const track = stream.getVideoTracks()[0];
        const settings = track.getSettings();
        console.log('Camera settings:', settings);
        setIsMirrored(settings.facingMode !== 'environment');
        
        videoRef.current.onloadedmetadata = async () => {
          try {
            await videoRef.current?.play();
            console.log('Camera stream active');
            setStreamActive(true);
            setError(null);
            
            // Wait a bit for camera to stabilize, then do initial scan
            setTimeout(() => {
              if (!initialScanDone) {
                captureAndAnalyze();
              }
            }, 1000);
          } catch (playErr) {
            console.error('Video play error:', playErr);
            setError("Unable to start video stream.");
          }
        };
      }
    } catch (err) {
      console.error('Camera access error:', err);
      setError("Unable to access camera. Please check permissions.");
      setStreamActive(false);
    }
  };

  useEffect(() => {
    return () => {
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject;
        stream.getTracks().forEach(track => track.stop());
      }
      if (audioContextRef.current) audioContextRef.current.close();
      if (spotifyPlayer) spotifyPlayer.disconnect();
      if (scanIntervalRef.current) clearInterval(scanIntervalRef.current);
    };
  }, []);

  // Audio Preview Logic (Fallback)
  const fetchAudioPreview = async (song) => {
    setIsLoadingAudio(true);
    setAudioUrl(null);
    setAudioError(false);
    setIsUsingSpotify(false);
    
    const cleanStr = (str) => str.replace(/\(.*\)|\[.*\]/g, '').replace(/-.*$/, '').trim();

    try {
      const queries = [`${song.title} ${song.artist}`, `${cleanStr(song.title)} ${song.artist}`, `${cleanStr(song.title)}`];
      let foundUrl = null;

      for (const q of queries) {
        if (foundUrl) break;
        try {
          const country = ['Tamil', 'Telugu', 'Malayalam', 'Kannada', 'Hindi'].includes(selectedLanguage) ? 'IN' : 'US';
          const res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=music&entity=song&limit=1&country=${country}`);
          const data = await res.json();
          if (data.results && data.results.length > 0 && data.results[0].previewUrl) {
            foundUrl = data.results[0].previewUrl;
          }
        } catch (e) {}
      }

      if (foundUrl) {
        setAudioUrl(foundUrl);
      } else {
        setAudioError(true);
        setIsPlaying(false);
      }
    } catch (e) {
      setAudioError(true);
      setIsPlaying(false);
    } finally {
      setIsLoadingAudio(false);
    }
  };

  // Trigger audio fetch when song changes
  useEffect(() => {
    if (result && result.recommended_playlist.songs[currentSongIndex]) {
      const song = result.recommended_playlist.songs[currentSongIndex];
      
      // Pause all
      if (audioRef.current) { audioRef.current.pause(); audioRef.current.currentTime = 0; }
      if (spotifyPlayer) spotifyPlayer.pause();
      setIsPlaying(false);

      if (isSpotifyReady) {
        playSpotifyTrack(song);
      } else {
        fetchAudioPreview(song);
      }
    }
  }, [currentSongIndex, result, isSpotifyReady]);

  // Handle Play/Pause
  useEffect(() => {
    if (isUsingSpotify && spotifyPlayer) {
      if (isPlaying) spotifyPlayer.resume();
      else spotifyPlayer.pause();
    } else {
      const audio = audioRef.current;
      if (!audio || !audioUrl) return;
      if (isPlaying) {
        initAudioContext();
        audio.play().catch(() => setIsPlaying(false));
      } else {
        audio.pause();
      }
    }
  }, [isPlaying, audioUrl, isUsingSpotify]);

  // Volume
  useEffect(() => {
    const vol = isMuted ? 0 : volume;
    if (audioRef.current) audioRef.current.volume = vol;
    if (spotifyPlayer) spotifyPlayer.setVolume(vol);
  }, [volume, isMuted, spotifyPlayer]);

  const handleAudioLoaded = () => { if (audioUrl && !isUsingSpotify) setIsPlaying(true); };
  const handleAudioEnded = () => {
     if (result && currentSongIndex < result.recommended_playlist.songs.length - 1) {
        setCurrentSongIndex(prev => prev + 1);
     } else {
        setIsPlaying(false);
     }
  };

  const captureAndAnalyze = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current || isAnalyzing) return;
    setIsAnalyzing(true);
    setError(null);
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setIsAnalyzing(false);
      return;
    }

    // Check if video is actually playing and has dimensions
    if (video.videoWidth === 0 || video.videoHeight === 0) {
      setError("Camera not ready. Please wait...");
      setIsAnalyzing(false);
      return;
    }

    // Optimize canvas size for mobile (max 1280px width)
    const maxWidth = 1280;
    const scale = Math.min(1, maxWidth / video.videoWidth);
    canvas.width = video.videoWidth * scale;
    canvas.height = video.videoHeight * scale;
    
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    // Reduce quality for mobile (0.7 instead of 0.8)
    const base64 = canvas.toDataURL('image/jpeg', 0.7);
    
    console.log('Capturing image for analysis...', {
      videoSize: `${video.videoWidth}x${video.videoHeight}`,
      canvasSize: `${canvas.width}x${canvas.height}`,
      imageSize: `${(base64.length / 1024).toFixed(2)} KB`
    });

    try {
      const data = await analyzeEmotion(base64, selectedLanguage);
      console.log('Analysis successful:', data.emotion);
      setResult(data);
      setCurrentSongIndex(0); 
      setError(null);
      
      // Mark initial scan as done and start background scanning
      if (!initialScanDone) {
        setInitialScanDone(true);
        setBackgroundScanning(true);
      }
    } catch (err) {
      console.error('Analysis error:', err);
      const errorMsg = err.message || "Failed to analyze emotion. Please try again.";
      setError(errorMsg);
    } finally {
      setIsAnalyzing(false);
    }
  }, [isAnalyzing, selectedLanguage, initialScanDone]);

  // Background emotion scanning - runs every 10 seconds after initial scan
  useEffect(() => {
    if (backgroundScanning && streamActive && initialScanDone) {
      console.log('Starting background emotion monitoring...');
      scanIntervalRef.current = setInterval(() => {
        if (!isAnalyzing) {
          captureAndAnalyze();
        }
      }, 10000); // Scan every 10 seconds
      
      return () => {
        if (scanIntervalRef.current) {
          clearInterval(scanIntervalRef.current);
          console.log('Stopped background monitoring');
        }
      };
    }
  }, [backgroundScanning, streamActive, initialScanDone, captureAndAnalyze, isAnalyzing]);

  // Bounding Box
  useEffect(() => {
    if (!result || !canvasRef.current || !videoRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    let [ymin, xmin, ymax, xmax] = result.face_box;
    if (isMirrored) {
       const originalXmin = xmin;
       xmin = 1000 - xmax;
       xmax = 1000 - originalXmin;
    }
    const width = canvas.width;
    const height = canvas.height;
    const x = (xmin / 1000) * width;
    const y = (ymin / 1000) * height;
    const boxW = ((xmax - xmin) / 1000) * width;
    const boxH = ((ymax - ymin) / 1000) * height;
    const color = MOOD_COLORS[result.emotion];

    // Smooth transition for box? We redraw every frame if using requestAnimationFrame, but here we depend on result.
    // We can just draw once per result update.
    
    ctx.shadowColor = color;
    ctx.shadowBlur = 20;
    ctx.lineWidth = 4;
    ctx.strokeStyle = color;
    ctx.strokeRect(x, y, boxW, boxH);
    ctx.fillStyle = color;
    ctx.fillRect(x, y - 40, 160, 40);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#000000";
    ctx.font = "bold 20px 'Space Grotesk'";
    ctx.fillText(`${result.emotion.toUpperCase()}`, x + 10, y - 12);
  }, [result, isMirrored]);

  const currentMood = result?.emotion || Emotion.UNKNOWN;
  const activeColor = MOOD_COLORS[currentMood];
  const bgGradient = MOOD_GRADIENTS[currentMood];
  const currentSong = result?.recommended_playlist.songs[currentSongIndex];

  const openInSpotify = (song) => {
    const query = encodeURIComponent(`${song.title} ${song.artist}`);
    window.open(`https://open.spotify.com/search/${query}`, '_blank');
  };

  return (
    <div className={`min-h-screen w-full bg-black relative flex items-center justify-center p-4 md:p-8 transition-colors duration-1000`}>
      <audio ref={audioRef} crossOrigin="anonymous" src={audioUrl || undefined} onLoadedData={handleAudioLoaded} onEnded={handleAudioEnded} onError={() => { setIsPlaying(false); setAudioError(true); }} playsInline />

      {/* Background Ambience */}
      <div className={`absolute inset-0 bg-gradient-to-br ${bgGradient} opacity-30 pointer-events-none transition-all duration-1000 ease-in-out`} />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_transparent_0%,_#000000_100%)] pointer-events-none" />

      {/* Main Grid */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 w-full max-w-7xl lg:h-[85vh] h-auto">
        
        {/* Left Col */}
        <div className="lg:col-span-8 flex flex-col gap-4 h-full min-h-[500px]">
          {/* Header */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between glass-panel p-4 rounded-2xl gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center border border-white/20">
                <Activity className="w-5 h-5 animate-pulse" style={{ color: activeColor }} />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight">MOOD MELODY AI</h1>
                <p className="text-xs text-gray-400">EMOTION RECOGNITION SYSTEM</p>
              </div>
            </div>
            
            <div className="flex items-center gap-3 w-full sm:w-auto flex-wrap">
               {/* Spotify Connect Button */}
               <button
                onClick={() => setShowSettings(!showSettings)}
                className={`p-2 rounded-full transition-colors ${isSpotifyReady ? 'bg-green-500 text-black' : 'bg-white/5 text-gray-400 hover:text-white'}`}
                title="Spotify Settings"
               >
                 <Settings size={20} className={isSpotifyReady ? "animate-spin-slow" : ""} />
               </button>

              <div className="relative">
                <Globe size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                <select value={selectedLanguage} onChange={(e) => setSelectedLanguage(e.target.value)} className="pl-9 pr-8 py-2 rounded-lg bg-white/5 text-gray-200 border border-white/10 hover:bg-white/10 outline-none cursor-pointer text-sm font-medium transition-colors w-full sm:w-auto appearance-none">
                  {LANGUAGES.map(lang => <option key={lang} value={lang} className="bg-gray-900">{lang}</option>)}
                </select>
              </div>

              {backgroundScanning && (
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-green-500/20 border border-green-500/50">
                  <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                  <span className="text-xs font-medium text-green-400">MONITORING</span>
                </div>
              )}
              {!streamActive && (
                <button onClick={startCamera} className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white text-black px-4 py-2 rounded-lg font-bold hover:bg-gray-200 transition-colors whitespace-nowrap">
                  <Camera size={18} /> START SCAN
                </button>
              )}
               {streamActive && (
                <button onClick={() => setIsMirrored(!isMirrored)} className="p-2 rounded-lg bg-white/5 text-gray-400 hover:text-white border border-white/10">
                  <RefreshCcw size={18} className={isMirrored ? "scale-x-[-1]" : ""} />
                </button>
              )}
            </div>
          </div>

          {/* Spotify Settings Modal */}
          {showSettings && (
             <div className="glass-panel p-6 rounded-2xl flex flex-col gap-4 animate-in fade-in slide-in-from-top-4 relative z-50">
                <div className="flex items-center justify-between">
                   <h3 className="text-lg font-bold flex items-center gap-2">
                     <div className="w-6 h-6 rounded-full bg-[#1DB954] flex items-center justify-center text-black font-bold">S</div>
                     Spotify Integration
                   </h3>
                   <button onClick={() => setShowSettings(false)} className="text-gray-400 hover:text-white">Close</button>
                </div>
                
                {isSpotifyReady ? (
                   <div className="bg-green-500/10 border border-green-500/30 p-4 rounded-lg flex items-center justify-between">
                      <div className="flex items-center gap-2 text-green-400">
                         <Check size={18} />
                         <span className="font-medium">Connected to Spotify</span>
                      </div>
                      <button onClick={logoutSpotify} className="flex items-center gap-1 text-xs text-red-300 hover:text-red-200">
                         <LogOut size={14} /> Disconnect
                      </button>
                   </div>
                ) : (
                   <div className="space-y-4">
                      <p className="text-sm text-gray-400">
                        To enable full playback, register an app at <a href="https://developer.spotify.com/dashboard" target="_blank" className="text-white underline">developer.spotify.com</a>.
                      </p>
                      <div className="bg-white/5 p-3 rounded text-xs text-gray-400 break-all font-mono">
                         <span className="block text-gray-500 mb-1">Add this Redirect URI to your Spotify App:</span>
                         {window.location.origin + window.location.pathname}
                      </div>
                      <div className="flex gap-2">
                         <input 
                           type="text" 
                           placeholder="Enter Spotify Client ID" 
                           value={spotifyClientId}
                           onChange={(e) => setSpotifyClientId(e.target.value)}
                           className="flex-1 bg-black/50 border border-white/20 rounded px-3 py-2 text-sm outline-none focus:border-white/50"
                         />
                         <button onClick={handleSpotifyLogin} className="bg-[#1DB954] hover:bg-[#1ed760] text-black font-bold px-4 py-2 rounded text-sm transition-colors">
                            Connect
                         </button>
                      </div>
                   </div>
                )}
             </div>
          )}

          {/* Camera Viewport */}
          <div className="relative flex-1 rounded-3xl overflow-hidden border border-white/10 bg-black shadow-2xl group min-h-[300px]">
             {isAnalyzing && !initialScanDone && <div className="scan-line z-20" />}
             <video ref={videoRef} autoPlay playsInline muted onLoadedMetadata={() => { if(canvasRef.current && videoRef.current) { canvasRef.current.width = videoRef.current.videoWidth; canvasRef.current.height = videoRef.current.videoHeight; } }} className={`absolute inset-0 w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity ${isMirrored ? '-scale-x-100' : ''}`} />
             <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none z-10" />
             {!streamActive && (
              <div className="absolute inset-0 flex items-center justify-center flex-col text-gray-500 gap-4 p-4 text-center">
                 <div className="w-16 h-16 rounded-full border-2 border-dashed border-gray-700 animate-spin-slow" />
                 <p>Initialize camera to begin analysis...</p>
              </div>
            )}
             {error && <div className="absolute top-4 left-4 right-4 bg-red-500/20 backdrop-blur-md border border-red-500 text-red-200 p-3 rounded-lg flex items-center gap-2 z-30"><AlertCircle size={20} className="shrink-0" /><span className="text-sm">{error}</span></div>}
             {isAnalyzing && !initialScanDone && (
              <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-30">
                <div className="flex items-center gap-2 bg-white/10 backdrop-blur-md border border-white/20 text-white px-6 py-3 rounded-full font-semibold shadow-[0_0_20px_rgba(255,255,255,0.1)]">
                  <div className="w-3 h-3 rounded-full bg-yellow-400 animate-pulse" />
                  <span>SCANNING YOUR MOOD...</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Col */}
        <div className="lg:col-span-4 flex flex-col gap-4 h-full min-h-[400px]">
           {/* Emotion Status */}
           <div className="glass-panel p-6 rounded-2xl flex flex-col items-center justify-center text-center gap-2 border-l-4 transition-colors duration-500" style={{ borderLeftColor: activeColor }}>
              <span className="text-gray-400 text-xs uppercase tracking-widest">Detected Mood</span>
              <h2 className="text-4xl font-bold tracking-tight transition-all duration-500" style={{ color: activeColor, textShadow: `0 0 20px ${activeColor}55` }}>
                 {currentMood.toUpperCase()}
              </h2>
           </div>

           {/* Music Player */}
           <div className="flex-1 glass-panel rounded-2xl p-6 flex flex-col gap-6 relative overflow-hidden min-h-[300px]">
             {/* Breathing Background Glow */}
             <div 
               className="absolute -top-20 -right-20 w-64 h-64 rounded-full blur-[80px] opacity-20 transition-all duration-1000 animate-pulse"
               style={{ backgroundColor: activeColor }}
             />

             <div className="relative z-10 flex items-center justify-between">
                <div className="flex items-center gap-2 text-white/70">
                   {isUsingSpotify ? <div className="w-4 h-4 rounded-full bg-[#1DB954]" /> : <Music size={18} />}
                   <span className="text-sm font-medium tracking-wide">
                      {isUsingSpotify ? 'SPOTIFY CONNECT' : 'SONIC CURATION'}
                   </span>
                </div>
             </div>

             {result ? (
               <>
                 <div className="space-y-1 z-10 animate-in slide-in-from-bottom-2 duration-500">
                   <h3 className="text-2xl font-bold leading-tight line-clamp-2">{result.recommended_playlist.title}</h3>
                   <p className="text-sm text-gray-400 line-clamp-2">{result.recommended_playlist.description}</p>
                 </div>

                 {currentSong && (
                   <div className="bg-white/5 border border-white/10 rounded-xl p-4 flex flex-col gap-4 z-10 mt-auto transition-all duration-500">
                     <div className="flex items-start justify-between gap-2 animate-in fade-in duration-300" key={currentSong.title}>
                        <div className="min-w-0">
                          <h4 className="font-bold text-lg text-white truncate">{currentSong.title}</h4>
                          <p className="text-sm text-gray-400 truncate">{currentSong.artist}</p>
                        </div>
                        <button onClick={() => openInSpotify(currentSong)} className="flex items-center gap-1.5 bg-[#1DB954] hover:bg-[#1ed760] text-black px-3 py-1.5 rounded-full text-xs font-bold transition-transform hover:scale-105 shadow-lg shadow-green-900/20 shrink-0">
                           <span>Open</span><ExternalLink size={14} />
                        </button>
                     </div>
                     
                     <div className="relative">
                       <Visualizer analyser={analyserRef.current} isPlaying={isPlaying && (!audioError || isUsingSpotify)} color={activeColor} />
                       {!isUsingSpotify && audioError && (
                         <div className="absolute inset-0 flex items-center justify-center bg-black/60 rounded backdrop-blur-sm">
                           <div className="flex items-center gap-2 text-xs text-red-300"><WifiOff size={14} /><span>Preview Unavailable</span></div>
                         </div>
                       )}
                     </div>
                     
                     <div className="flex items-center justify-between pt-2">
                        <button onClick={() => setCurrentSongIndex(prev => Math.max(0, prev - 1))} className="p-2 hover:bg-white/10 rounded-full transition-colors text-gray-300" disabled={currentSongIndex === 0}><SkipBack size={24} /></button>
                        <button onClick={() => setIsPlaying(!isPlaying)} disabled={isLoadingAudio || (audioError && !isUsingSpotify)} className={`p-4 rounded-full bg-white text-black hover:scale-105 transition-transform shadow-lg shadow-white/10 flex items-center justify-center w-14 h-14 ${isLoadingAudio || (audioError && !isUsingSpotify) ? 'opacity-80' : ''}`}>
                           {isLoadingAudio ? <Loader2 size={24} className="animate-spin" /> : isPlaying ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" className="ml-1" />}
                        </button>
                         <button onClick={() => setCurrentSongIndex(prev => Math.min(result.recommended_playlist.songs.length - 1, prev + 1))} className="p-2 hover:bg-white/10 rounded-full transition-colors text-gray-300" disabled={currentSongIndex === result.recommended_playlist.songs.length - 1}><SkipForward size={24} /></button>
                     </div>
                     
                     <div className="flex items-center gap-2 mt-2">
                        <button onClick={() => setIsMuted(!isMuted)} className="text-gray-400 hover:text-white transition-colors">{isMuted || volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}</button>
                        <input type="range" min="0" max="1" step="0.01" value={isMuted ? 0 : volume} onChange={(e) => { setVolume(parseFloat(e.target.value)); setIsMuted(false); }} className="w-full h-1 bg-white/20 rounded-lg appearance-none cursor-pointer accent-white" />
                     </div>
                   </div>
                 )}

                 <div className="space-y-2 z-10 max-h-[150px] overflow-y-auto pr-2 custom-scrollbar">
                    {result.recommended_playlist.songs.map((song, idx) => (
                      <div key={idx} onClick={() => { setCurrentSongIndex(idx); setIsPlaying(true); }} className={`flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-all duration-300 ${idx === currentSongIndex ? 'bg-white/10 border border-white/10 scale-[1.02]' : 'hover:bg-white/5 border border-transparent'}`}>
                         <div className={`w-1 h-8 rounded-full ${idx === currentSongIndex ? 'bg-current' : 'bg-gray-700'}`} style={{ color: idx === currentSongIndex ? activeColor : undefined }} />
                         <div className="flex-1 min-w-0">
                            <div className={`text-sm font-medium truncate ${idx === currentSongIndex ? 'text-white' : 'text-gray-400'}`}>{song.title}</div>
                            <div className="text-xs text-gray-500 truncate">{song.artist}</div>
                         </div>
                         {idx === currentSongIndex && isPlaying && (!audioError || isUsingSpotify) && <div className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: activeColor }} />}
                      </div>
                    ))}
                 </div>
               </>
             ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center text-gray-500 gap-4 z-10">
                   <div className="w-20 h-20 rounded-full bg-white/5 flex items-center justify-center animate-pulse"><Music size={32} className="opacity-20" /></div>
                   <p>Scan your face to generate a sonic atmosphere.</p>
                </div>
             )}
           </div>
        </div>
      </div>
    </div>
  );
}
