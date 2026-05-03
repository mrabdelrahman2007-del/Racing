import { useEffect, useRef, useState, useCallback, ChangeEvent } from 'react';
import { io, Socket } from 'socket.io-client';
import { nanoid } from 'nanoid';
import { motion, AnimatePresence, useMotionValue } from 'motion/react';
import { Trophy, Users, Car, Play, Copy, Check, ChevronRight, Wifi, ShieldAlert, Send, Bot, ChevronsUp, Crosshair } from 'lucide-react';

// --- Constants & Types ---

const CANVAS_WIDTH = 1200;
const CANVAS_HEIGHT = 800;

interface Player {
  id: string;
  name: string;
  color: string;
  avatar?: string;
  x: number;
  y: number;
  angle: number;
  speed?: number;
  isBoosting?: boolean;
}

interface Missile {
  id: string;
  x: number;
  y: number;
  angle: number;
  ownerId: string;
  targetId: string | null;
}

interface LobbyUser {
  id: string;
  name: string;
  color: string;
  avatar?: string;
  networkId: string;
}

interface Invite {
  from: string;
  fromId: string;
  roomId: string;
}

// --- Lobby Component ---

function Lobby({ 
  onJoin, 
  onSinglePlayer,
  socket, 
  name, 
  setName, 
  color, 
  setColor,
  avatar,
  setAvatar,
  isConnected
}: { 
  onJoin: (roomId: string) => void;
  onSinglePlayer: (diff: 'easy' | 'pro' | 'legend') => void;
  socket: Socket | null;
  name: string;
  setName: (n: string) => void;
  color: string;
  setColor: (c: string) => void;
  avatar: string | null;
  setAvatar: (a: string | null) => void;
  isConnected: boolean;
}) {
  const [roomId, setRoomId] = useState('');
  const [showDiscovery, setShowDiscovery] = useState(false);
  const [showSinglePlayer, setShowSinglePlayer] = useState(false);
  const [nearbyPlayers, setNearbyPlayers] = useState<LobbyUser[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!socket || !isConnected) return;

    socket.emit('enter-lobby', { name: name || 'Driver', color, avatar });

    const handleNearby = (users: LobbyUser[]) => setNearbyPlayers(users);
    const handleEntered = (user: LobbyUser) => {
      setNearbyPlayers(prev => {
        if (prev.find(u => u.id === user.id)) return prev;
        return [...prev, user];
      });
    };
    const handleLeft = (id: string) => {
      setNearbyPlayers(prev => prev.filter(u => u.id !== id));
    };

    socket.on('nearby-players', handleNearby);
    socket.on('player-entered-lobby', handleEntered);
    socket.on('player-left-lobby', handleLeft);

    return () => {
      socket.off('nearby-players', handleNearby);
      socket.off('player-entered-lobby', handleEntered);
      socket.off('player-left-lobby', handleLeft);
    };
  }, [socket, isConnected, name, color, avatar]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_SIZE = 120;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_SIZE) {
            height *= MAX_SIZE / width;
            width = MAX_SIZE;
          }
        } else {
          if (height > MAX_SIZE) {
            width *= MAX_SIZE / height;
            height = MAX_SIZE;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);
        setAvatar(canvas.toDataURL('image/jpeg', 0.7));
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleCreate = () => {
    const newRoom = nanoid(6);
    onJoin(newRoom);
  };

  const handleJoin = () => {
    if (roomId) onJoin(roomId);
  };

  const handleInvite = (to: string) => {
    const tempRoomId = nanoid(6);
    socket?.emit('send-invite', { to, roomId: tempRoomId });
    onJoin(tempRoomId);
  };

  return (
    <div className="fixed inset-0 bg-[#0a0a0a] text-white flex items-center justify-center p-4 font-sans overflow-hidden select-none touch-none overscroll-none">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md bg-[#111] border border-white/10 rounded-3xl p-6 shadow-2xl relative"
      >
        <div className="flex flex-col items-center mb-6">
          <div className="relative group">
            <div 
              onClick={() => fileInputRef.current?.click()}
              className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mb-4 border border-white/10 overflow-hidden cursor-pointer hover:border-white/30 transition-all shadow-inner"
            >
              {avatar ? (
                <img src={avatar} alt="Avatar" className="w-full h-full object-cover" />
              ) : (
                <Car className="text-white w-10 h-10" />
              )}
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                <span className="text-[10px] font-black text-white">EDIT</span>
              </div>
            </div>
            <input 
              type="file" 
              ref={fileInputRef} 
              className="hidden" 
              accept="image/*" 
              onChange={handleFileChange} 
            />
          </div>
          <h1 className="text-2xl font-black italic tracking-tighter uppercase">Mobile LAN Racer</h1>
          <div 
            className={`flex items-center gap-1.5 mt-2 px-3 py-1 border rounded-full transition-colors ${isConnected ? 'bg-green-500/10 border-green-500/20' : 'bg-red-500/10 border-red-500/20'}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${isConnected ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`} />
            <span className={`text-[9px] font-black uppercase tracking-widest ${isConnected ? 'text-green-500' : 'text-red-500'}`}>
              {isConnected ? 'Server Connected' : 'Connecting...'}
            </span>
          </div>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[10px] font-black text-white/30 uppercase tracking-widest ml-1">Driver</label>
              <input 
                type="text" 
                placeholder="Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-white/30 transition-colors font-bold text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black text-white/30 uppercase tracking-widest ml-1">Car</label>
              <div className="flex gap-2">
                <input 
                  type="color" 
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="w-12 h-11 bg-transparent border-0 cursor-pointer rounded-xl overflow-hidden shrink-0"
                />
                <input 
                  type="text" 
                  value={color}
                  readOnly
                  className="flex-1 bg-white/5 border border-white/10 rounded-xl px-2 py-3 font-mono text-[10px] font-black text-white/30 text-center"
                />
              </div>
            </div>
          </div>

          <div className="pt-2 space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-[10px] font-black text-white/30 uppercase tracking-widest">Local Network Drivers</span>
                <span className="text-[10px] font-bold text-green-500">{nearbyPlayers.length} ONLINE</span>
              </div>
              
              <div className="bg-white/5 border border-white/10 rounded-2xl min-h-[120px] max-h-[160px] overflow-y-auto custom-scrollbar">
                {nearbyPlayers.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center gap-3 py-8 opacity-20">
                    <Wifi className="w-6 h-6 animate-pulse" />
                    <p className="text-[10px] font-black uppercase tracking-widest italic">Scanning network...</p>
                  </div>
                ) : (
                  <div className="p-2 space-y-1.5">
                    {nearbyPlayers.map(p => (
                      <div key={p.id} className="flex items-center justify-between bg-white/[0.02] border border-white/5 p-3 rounded-xl hover:border-white/20 transition-all">
                        <div className="flex items-center gap-3">
                          {p.avatar ? (
                            <img src={p.avatar} className="w-8 h-8 rounded-full object-cover border border-white/10 shadow-lg" alt="" />
                          ) : (
                            <div className="w-8 h-8 rounded-lg flex items-center justify-center border border-white/10" style={{ backgroundColor: p.color }}>
                              <Car className="w-4 h-4 text-black/40" />
                            </div>
                          )}
                          <div className="flex flex-col">
                            <span className="text-xs font-black">{p.name}</span>
                            <span className="text-[8px] font-bold text-white/20 uppercase tracking-widest mt-0.5">Ready to race</span>
                          </div>
                        </div>
                        <button 
                          onClick={() => handleInvite(p.id)}
                          className="bg-white text-black text-[9px] font-black px-4 py-2 rounded-lg active:scale-95 transition-all uppercase"
                        >
                          INVITE
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button 
                onClick={handleCreate}
                className="bg-white text-black font-black py-4 rounded-xl flex items-center justify-center gap-2 shadow-xl active:scale-95 transition-all uppercase tracking-widest text-xs"
              >
                HOST NEW
              </button>
              <div className="relative group flex">
                <input 
                  type="text" 
                  placeholder="CODE"
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value.toUpperCase())}
                  className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-4 focus:outline-none focus:border-white/30 transition-colors font-mono font-bold text-center text-sm"
                />
                {roomId && (
                  <button 
                    onClick={handleJoin}
                    className="absolute inset-0 bg-green-500 text-black font-black flex items-center justify-center rounded-xl text-[10px] tracking-widest"
                  >
                    JOIN SESSION
                  </button>
                )}
              </div>
            </div>

            <div className="pt-2">
              <p className="text-[10px] font-black italic tracking-[0.3em] text-white/50 mb-4">DRIVE TO WIN</p>
              <button 
                onClick={() => setShowSinglePlayer(!showSinglePlayer)}
                className="w-full text-[10px] font-black text-white/20 hover:text-white/40 transition-colors uppercase tracking-[0.3em] py-2 flex items-center justify-center gap-2"
              >
                {showSinglePlayer ? 'HIDE MODES' : 'SINGLE PLAYER'}
                <ChevronRight className={`w-3 h-3 transition-transform ${showSinglePlayer ? 'rotate-90' : ''}`} />
              </button>

              <AnimatePresence>
                {showSinglePlayer && (
                  <motion.div 
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden bg-white/5 border border-white/10 rounded-xl p-3 grid grid-cols-3 gap-2 mt-2"
                  >
                    {['easy', 'pro', 'legend'].map((d) => (
                      <button 
                        key={d}
                        onClick={() => onSinglePlayer(d as any)}
                        className="bg-white/5 border border-white/5 py-2.5 rounded-lg text-[10px] font-black uppercase tracking-tighter hover:bg-white/10"
                      >
                        {d}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

interface JoystickProps {
  onMove: (x: number, y: number) => void;
}

function VirtualJoystick({ onMove }: JoystickProps) {
  const joystickRadius = 50;
  const x = useMotionValue(0);
  const y = useMotionValue(0);

  return (
    <div className="relative w-32 h-32 bg-white/5 backdrop-blur-md border border-white/10 rounded-full flex items-center justify-center pointer-events-auto select-none">
      <motion.div
        drag
        dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
        dragElastic={0}
        style={{ x, y }}
        onDrag={(_, info) => {
          const dx = info.offset.x;
          const dy = info.offset.y;
          const distance = Math.sqrt(dx * dx + dy * dy);
          
          if (distance > joystickRadius) {
            const angle = Math.atan2(dy, dx);
            x.set(Math.cos(angle) * joystickRadius);
            y.set(Math.sin(angle) * joystickRadius);
            onMove(Math.cos(angle), Math.sin(angle));
          } else {
            x.set(dx);
            y.set(dy);
            onMove(dx / joystickRadius, dy / joystickRadius);
          }
        }}
        onDragEnd={() => {
          x.set(0);
          y.set(0);
          onMove(0, 0);
        }}
        className="w-14 h-14 bg-white/20 border border-white/40 rounded-full shadow-2xl flex items-center justify-center cursor-grab active:cursor-grabbing z-10"
      >
        <div className="w-6 h-6 bg-white/20 rounded-full" />
      </motion.div>
      {/* Visual Guides */}
      <div className="absolute inset-0 border border-white/5 rounded-full scale-[0.8] pointer-events-none" />
    </div>
  );
}

// --- Game Engine ---

function Game({ roomId, name, color, isSinglePlayer, difficulty, socket }: { 
  roomId: string, 
  name: string, 
  color: string, 
  isSinglePlayer?: boolean,
  difficulty?: 'easy' | 'pro' | 'legend',
  socket: Socket
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [players, setPlayers] = useState<Record<string, Player>>({});
  const [missileCooldown, setMissileCooldown] = useState(0);
  const [isHitEffect, setIsHitEffect] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  
  const missilesRef = useRef<Missile[]>([]);
  const playersRef = useRef<Record<string, Player>>({});
  
  useEffect(() => {
    playersRef.current = players;
  }, [players]);

  useEffect(() => {
    setIsTouchDevice('ontouchstart' in window || navigator.maxTouchPoints > 0);
  }, []);

  // Local car state
  const carRef = useRef<Player>({
    id: socket.id || 'player-1',
    name,
    color,
    x: 400,
    y: 300,
    angle: 0,
    speed: 0
  });

  // AI states for single player
  const aiCarsRef = useRef<Record<string, { x: number, y: number, angle: number, speed: number, targetAngle: number, name: string, color: string }>>({});

  useEffect(() => {
    if (isSinglePlayer) {
      const aiDiffs = {
        easy: { speed: 6, turn: 0.03 },
        pro: { speed: 9, turn: 0.05 },
        legend: { speed: 12, turn: 0.08 }
      };
      
      const config = aiDiffs[difficulty || 'easy'];
      
      aiCarsRef.current = {
        'ai-1': { x: 500, y: 400, angle: 0, speed: 0, targetAngle: 0, name: 'AI Driver A', color: '#ff4d4d' },
        'ai-2': { x: 300, y: 500, angle: 0, speed: 0, targetAngle: 0, name: 'AI Driver B', color: '#4dff88' },
        'ai-3': { x: 600, y: 200, angle: 0, speed: 0, targetAngle: 0, name: 'AI Driver C', color: '#4d88ff' }
      };

      setPlayers({
        [carRef.current.id]: carRef.current,
        'ai-1': { id: 'ai-1', name: 'AI Alpha', color: '#ff4d4d', x: 500, y: 400, angle: 0 },
        'ai-2': { id: 'ai-2', name: 'AI Bravo', color: '#4dff88', x: 300, y: 500, angle: 0 },
        'ai-3': { id: 'ai-3', name: 'AI Gamma', color: '#4d88ff', x: 600, y: 200, angle: 0 },
      });
    }
  }, [isSinglePlayer, difficulty]);

  const keysRef = useRef<Record<string, boolean>>({});
  const touchKeysRef = useRef<Record<string, boolean>>({});
  const joystickRef = useRef<{ x: number, y: number }>({ x: 0, y: 0 });
  const isBoostActive = useRef(false);

  // Physics constants
  const ACCEL = 0.22;
  const DECEL = 0.15;
  const FRICTION = 0.96;
  const TURN_SPEED = 0.06;
  const MAX_SPEED = 12;
  const BOOST_MULTIPLIER = 1.6;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => keysRef.current[e.key] = true;
    const handleKeyUp = (e: KeyboardEvent) => keysRef.current[e.key] = false;
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  useEffect(() => {
    if (isSinglePlayer) return;

    socket.on('room-players', (pcs: Record<string, Player>) => {
      setPlayers(pcs);
      if (pcs[socket.id!]) {
        carRef.current.x = pcs[socket.id!].x;
        carRef.current.y = pcs[socket.id!].y;
      }
    });

    socket.on('player-updated', (p: Player) => {
      setPlayers(prev => ({ ...prev, [p.id]: p }));
    });

    socket.on('player-left', (id: string) => {
      setPlayers(prev => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    });

    socket.on('player-hit', ({ targetId }: { targetId: string }) => {
      if (targetId === carRef.current.id) {
        // Slow down significantly
        carRef.current.speed = (carRef.current.speed || 0) * 0.2;
        setIsHitEffect(true);
        setTimeout(() => setIsHitEffect(false), 2000);
        
        // Screen shake effect
        const canvas = canvasRef.current;
        if (canvas) {
          canvas.animate([
            { transform: 'translate(1px, 1px) rotate(0deg)' },
            { transform: 'translate(-1px, -2px) rotate(-1deg)' },
            { transform: 'translate(-3px, 0px) rotate(1deg)' },
            { transform: 'translate(3px, 2px) rotate(0deg)' },
            { transform: 'translate(1px, -1px) rotate(1deg)' },
            { transform: 'translate(-1px, 2px) rotate(-1deg)' },
            { transform: 'translate(-3px, 1px) rotate(0deg)' },
            { transform: 'translate(3px, 1px) rotate(-1deg)' },
            { transform: 'translate(-1px, -1px) rotate(1deg)' },
            { transform: 'translate(1px, 2px) rotate(0deg)' },
            { transform: 'translate(1px, -2px) rotate(-1deg)' },
            { transform: 'translate(0, 0) rotate(0deg)' }
          ], { duration: 500 });
        }
      }
    });

    socket.on('missile-fired', (m: Missile) => {
      missilesRef.current = [...missilesRef.current, m];
    });

    socket.on('missile-impact', (targetId: string) => {
       if (targetId === carRef.current.id) {
          setIsHitEffect(true);
          setTimeout(() => setIsHitEffect(false), 3000);
          carRef.current.speed = (carRef.current.speed || 0) * 0.3;
       }
    });

    return () => {
      socket.off('room-players');
      socket.off('player-updated');
      socket.off('player-left');
      socket.off('missile-fired');
      socket.off('missile-impact');
    };
  }, [socket, isSinglePlayer]);

  // Main Loop
  useEffect(() => {
    let frameId: number;
    let lastEmitTime = 0;

    const loop = (time: number) => {
      const car = carRef.current;
      const keys = keysRef.current;
      const tKeys = touchKeysRef.current;

      // Physics
      const forward = keys['ArrowUp'] || keys['w'] || tKeys['up'];
      const backward = keys['ArrowDown'] || keys['s'] || tKeys['down'];
      const left = keys['ArrowLeft'] || keys['a'] || tKeys['left'];
      const right = keys['ArrowRight'] || keys['d'] || tKeys['right'];

      // Joystick values
      const joyX = joystickRef.current.x;
      const joyY = joystickRef.current.y;

      // Steering and Acceleration
      const stickActive = Math.abs(joyX) > 0.1 || Math.abs(joyY) > 0.1;
      
      if (stickActive) {
        // Directional controls: face where the stick points
        const targetAngle = Math.atan2(joyY, joyX);
        let angleDiff = targetAngle - car.angle;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        
        // Smoothly rotate towards stick direction
        car.angle += angleDiff * 0.15;
        
        // Auto-accelerate based on stick magnitude, or use Gas button
        const magnitude = Math.sqrt(joyX * joyX + joyY * joyY);
        if (magnitude > 0.2) {
           car.speed = (car.speed || 0) + (isBoostActive.current ? ACCEL * 1.5 : ACCEL) * Math.min(1, magnitude);
        }
      } else {
        // Traditional controls (Keyboard)
        if (left) car.angle -= TURN_SPEED;
        if (right) car.angle += TURN_SPEED;
        
        if (forward) {
          car.speed = (car.speed || 0) + (isBoostActive.current ? ACCEL * 1.5 : ACCEL);
        }
        if (backward) {
          car.speed = (car.speed || 0) - DECEL;
        }
      }
      
      // Still allow button overrides even if stick is active
      if (!stickActive) {
        // (Handled above in else block)
      } else {
        // Button overrides for stick
        if (forward) car.speed = (car.speed || 0) + (isBoostActive.current ? ACCEL * 1.5 : ACCEL);
        if (backward) car.speed = (car.speed || 0) - DECEL;
      }
      
      car.speed = (car.speed || 0) * FRICTION;
      
      // Bound speed
      const currentMaxMultiplier = isBoostActive.current ? BOOST_MULTIPLIER * 1.6 : 1;
      const currentMaxSpeed = MAX_SPEED * currentMaxMultiplier * (isHitEffect ? 0.4 : 1);
      
      if (car.speed > currentMaxSpeed) car.speed = currentMaxSpeed;
      if (car.speed < -MAX_SPEED/2) car.speed = -MAX_SPEED/2;

      car.x += Math.cos(car.angle) * car.speed;
      car.y += Math.sin(car.angle) * car.speed;

      // Collision with other cars
      const targetPlayers = playersRef.current;
      Object.values(targetPlayers).forEach((p: Player) => {
        if (p.id === car.id) return;
        const dx = car.x - p.x;
        const dy = car.y - p.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 40) {
          // If hit by someone boosting
          if (p.isBoosting) {
            setMissileCooldown(5); // Reset cooldown
            car.speed *= 0.2; // Extra slow down
          } else {
            car.speed *= 0.4; // Immediately decrease speed significantly
          }
          
          const pushAngle = Math.atan2(dy, dx);
          car.x += Math.cos(pushAngle) * 5;
          car.y += Math.sin(pushAngle) * 5;
        }
      });

      // Missile Logic
      missilesRef.current = missilesRef.current.filter(m => {
        const target = targetPlayers[m.targetId || ''];
        if (target) {
          const dx = target.x - m.x;
          const dy = target.y - m.y;
          const desiredAngle = Math.atan2(dy, dx);
          
          let angleDiff = desiredAngle - m.angle;
          while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
          while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
          
          m.angle += Math.sign(angleDiff) * 0.15;
        }
        
        m.x += Math.cos(m.angle) * 15;
        m.y += Math.sin(m.angle) * 15;

        // Check hit
        let hit = false;
        Object.values(targetPlayers).forEach((p: Player) => {
          if (p.id === m.ownerId) return;
          const dist = Math.sqrt((p.x - m.x)**2 + (p.y - m.y)**2);
          if (dist < 30) {
            hit = true;
            if (m.ownerId === car.id) {
              socket.emit('missile-hit', { targetId: p.id });
            }
          }
        });

        if (m.x < 0 || m.x > CANVAS_WIDTH || m.y < 0 || m.y > CANVAS_HEIGHT) hit = true;
        return !hit;
      });

      // Cooldown timer
      if (missileCooldown > 0) {
        setMissileCooldown(prev => Math.max(0, prev - 1/60));
      }

      // Wall bouncing
      if (car.x < 20 || car.x > CANVAS_WIDTH - 20) {
        car.x = car.x < 20 ? 20 : CANVAS_WIDTH - 20;
        car.speed *= -0.5;
      }
      if (car.y < 20 || car.y > CANVAS_HEIGHT - 20) {
        car.y = car.y < 20 ? 20 : CANVAS_HEIGHT - 20;
        car.speed *= -0.5;
      }

      // AI Logic
      if (isSinglePlayer) {
        const aiDiffs = {
          easy: { maxSpeed: 5, turn: 0.03 },
          pro: { maxSpeed: 8, turn: 0.05 },
          legend: { maxSpeed: 11, turn: 0.07 }
        };
        const aiConfig = aiDiffs[difficulty || 'easy'];

        Object.keys(aiCarsRef.current).forEach(id => {
          const ai = aiCarsRef.current[id];
          
          // Target a point on the track ellipse
          const centerX = CANVAS_WIDTH / 2;
          const centerY = CANVAS_HEIGHT / 2;
          
          // Current progress on ellipse
          let progress = Math.atan2(ai.y - centerY, ai.x - centerX);
          progress += 0.05; // Look ahead

          const tx = centerX + Math.cos(progress) * 450;
          const ty = centerY + Math.sin(progress) * 250;

          const desiredAngle = Math.atan2(ty - ai.y, tx - ai.x);
          
          // Simple steering
          let angleDiff = desiredAngle - ai.angle;
          while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
          while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

          ai.angle += Math.sign(angleDiff) * Math.min(Math.abs(angleDiff), aiConfig.turn);
          ai.speed = Math.min(ai.speed + 0.1, aiConfig.maxSpeed);
          
          ai.x += Math.cos(ai.angle) * ai.speed;
          ai.y += Math.sin(ai.angle) * ai.speed;

          // Update players state for drawing
          setPlayers(prev => ({ 
            ...prev, 
            [id]: { id, name: ai.name, color: ai.color, x: ai.x, y: ai.y, angle: ai.angle } 
          }));
        });
      }

      // Emit position
      if (!isSinglePlayer && time - lastEmitTime > 16) {
        socket.emit('update-state', { x: car.x, y: car.y, angle: car.angle, isBoosting: isBoostActive.current });
        lastEmitTime = time;
      }

      // Draw
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        
        // Draw Track (Simple Grid & Boundary)
        ctx.strokeStyle = 'rgba(255,255,255,0.03)';
        ctx.lineWidth = 1;
        for(let i=0; i<CANVAS_WIDTH; i+=50) {
          ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, CANVAS_HEIGHT); ctx.stroke();
        }
        for(let i=0; i<CANVAS_HEIGHT; i+=50) {
          ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(CANVAS_WIDTH, i); ctx.stroke();
        }

        // Draw an actual track circuit
        ctx.strokeStyle = 'white';
        ctx.lineWidth = 100;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.globalAlpha = 0.05;
        ctx.beginPath();
        ctx.ellipse(CANVAS_WIDTH/2, CANVAS_HEIGHT/2, 450, 250, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1.0;

        // Finish Line
        ctx.strokeStyle = 'rgba(255,255,255,0.2)';
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 10]);
        ctx.beginPath();
        ctx.moveTo(CANVAS_WIDTH/2, CANVAS_HEIGHT/2 - 300);
        ctx.lineTo(CANVAS_WIDTH/2, CANVAS_HEIGHT/2 - 200);
        ctx.stroke();
        ctx.setLineDash([]);

        // Draw Boundary
        ctx.strokeStyle = 'rgba(255,255,255,0.2)';
        ctx.lineWidth = 4;
        ctx.strokeRect(10, 10, CANVAS_WIDTH - 20, CANVAS_HEIGHT - 20);

        // Draw Other Players & AI
        Object.values(players).forEach((p: Player) => {
          if (p.id === carRef.current.id) return;
          drawCar(ctx, p);
        });

        // Draw Missiles
        missilesRef.current.forEach(m => {
          ctx.save();
          ctx.translate(m.x, m.y);
          ctx.rotate(m.angle);
          ctx.fillStyle = '#ff3300';
          ctx.fillRect(-10, -3, 20, 6);
          ctx.fillStyle = 'yellow';
          ctx.beginPath();
          ctx.moveTo(-10, -5);
          ctx.lineTo(-20, 0);
          ctx.lineTo(-10, 5);
          ctx.fill();
          ctx.restore();
        });

        // Draw Self
        drawCar(ctx, carRef.current, true);
      }

      frameId = requestAnimationFrame(loop);
    };

    const drawCar = (ctx: CanvasRenderingContext2D, p: Player, isSelf = false) => {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);

      // Boost Flame if active and moving
      if (p.isBoosting && p.speed && Math.abs(p.speed) > 1) {
        ctx.save();
        ctx.translate(-22, 0);
        
        const flicker = Math.random() * 20;
        // Outer glow
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#ff4400';
        
        // Gradient for flame
        const grad = ctx.createLinearGradient(0, 0, -35 - flicker, 0);
        grad.addColorStop(0, '#fff');
        grad.addColorStop(0.2, '#ffcc00');
        grad.addColorStop(0.5, '#ff4400');
        grad.addColorStop(1, 'rgba(255, 0, 0, 0)');
        
        ctx.fillStyle = grad;
        
        // Main flame shape
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.quadraticCurveTo(-15, -8, -40 - flicker, 0);
        ctx.quadraticCurveTo(-15, 8, 0, 8);
        ctx.fill();
        
        // Inner core
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 12, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.restore();
      }

      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(-18, -8, 36, 20);

      // Body
      ctx.fillStyle = p.color;
      ctx.fillRect(-20, -10, 40, 20);
      
      // Windshield
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.fillRect(0, -8, 10, 16);

      // Highlights
      if (isSelf) {
        ctx.strokeStyle = 'white';
        ctx.lineWidth = 2;
        ctx.strokeRect(-21, -11, 42, 22);
      }

      // Wheels
      ctx.fillStyle = '#111';
      ctx.fillRect(-15, -12, 8, 4);
      ctx.fillRect(-15, 8, 8, 4);
      ctx.fillRect(7, -12, 8, 4);
      ctx.fillRect(7, 8, 8, 4);

      ctx.restore();

      // Name Label
      ctx.font = 'bold 12px Inter, sans-serif';
      ctx.fillStyle = 'white';
      ctx.textAlign = 'center';
      ctx.fillText(p.name + (isSelf ? ' (YOU)' : ''), p.x, p.y - 25);
    };

    frameId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frameId);
  }, [players, socket]);

  const copyRoom = () => {
    navigator.clipboard.writeText(roomId);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const fireMissile = () => {
    if (missileCooldown > 0) return;

    const car = carRef.current;
    let bestTarget: Player | null = null;
    let bestScore = -Infinity;

    Object.values(players).forEach((p: Player) => {
      if (p.id === car.id) return;
      const dx = p.x - car.x;
      const dy = p.y - car.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > 800) return;

      const angleToTarget = Math.atan2(dy, dx);
      let angleDiff = angleToTarget - car.angle;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

      // Must be in front (within 90 degrees)
      if (Math.abs(angleDiff) < Math.PI / 2) {
        const score = -dist + (1 - Math.abs(angleDiff) / Math.PI) * 500;
        if (score > bestScore) {
          bestScore = score;
          bestTarget = p;
        }
      }
    });

    if (bestTarget) {
      const newMissile: Missile = {
        id: nanoid(),
        x: car.x,
        y: car.y,
        angle: car.angle,
        ownerId: car.id,
        targetId: (bestTarget as Player).id
      };
      
      missilesRef.current = [...missilesRef.current, newMissile];
      socket.emit('missile-fired', newMissile);
      setMissileCooldown(5);
    } else {
      // Fire straight if no target
      const newMissile: Missile = {
        id: nanoid(),
        x: car.x,
        y: car.y,
        angle: car.angle,
        ownerId: car.id,
        targetId: null
      };
      missilesRef.current = [...missilesRef.current, newMissile];
      socket.emit('missile-fired', newMissile);
      setMissileCooldown(5);
    }
  };

  return (
    <div className="fixed inset-0 bg-[#050505] flex flex-col overflow-hidden select-none touch-none">
      {/* Header HUD */}
      <div className="h-14 border-b border-white/10 bg-black flex items-center justify-between px-4 z-20 shrink-0 shadow-2xl">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 bg-white/5 border border-white/10 px-3 py-1.5 rounded-lg">
            <span className="text-[10px] font-bold text-white/40 uppercase tracking-widest">{isSinglePlayer ? 'Level' : 'Room'}</span>
            <span className="font-mono text-white font-bold">{isSinglePlayer ? (difficulty?.toUpperCase() || 'EASY') : roomId}</span>
            {!isSinglePlayer && (
              <button onClick={copyRoom} className="text-white/40 hover:text-white transition-colors">
                {isCopied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
              </button>
            )}
          </div>
          <div className="hidden sm:flex items-center gap-2 bg-white/5 border border-white/10 px-3 py-1.5 rounded-lg">
            {isSinglePlayer ? <Bot className="w-3.5 h-3.5 text-white/40" /> : <Users className="w-3.5 h-3.5 text-white/40" />}
            <span className="text-xs font-bold text-white">{Object.keys(players).length} <span className="text-white/40">DRIVERS</span></span>
          </div>
        </div>
        
        <div className="flex -space-x-2">
          {Object.values(players).map((p: Player) => (
            <div 
              key={p.id} 
              title={p.name}
              className="w-10 h-10 rounded-full border-2 border-[#0a0a0a] flex items-center justify-center text-xs font-bold shrink-0 overflow-hidden"
              style={{ backgroundColor: p.color, color: getContrastColor(p.color) }}
            >
              {p.avatar ? (
                <img src={p.avatar} className="w-full h-full object-cover" alt="" />
              ) : (
                p.name.charAt(0).toUpperCase()
              )}
            </div>
          ))}
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right hidden sm:block">
            <div className="text-[10px] font-bold text-white/40 uppercase tracking-widest leading-none">Net Status</div>
            <div className={`text-[10px] font-black flex items-center gap-1.5 justify-end text-green-500`}>
              <Wifi className="w-3 h-3" />
              LOCAL LAN: 5MS
            </div>
          </div>
        </div>
      </div>

      {/* Game Canvas Container */}
      <div className="flex-1 relative flex items-center justify-center overflow-auto p-4 sm:p-8">
        <div className="relative border border-white/10 shadow-2xl rounded-sm overflow-hidden bg-[#0d0d0d]">
          <canvas 
            ref={canvasRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            className="block w-full max-w-[90vw] max-h-[75vh] object-contain"
          />
          {/* Controls Overlay */}
          <div className="absolute bottom-6 left-6 p-4 bg-black/60 backdrop-blur-md rounded-xl border border-white/10 text-white/40 pointer-events-none hidden sm:block">
            <p className="text-[10px] font-bold uppercase tracking-widest mb-2">Controls</p>
            <div className="flex gap-4 items-center">
              <div className="flex gap-1 items-center">
                <span className="bg-white/10 px-1.5 py-1 rounded text-xs text-white">W/S</span>
                <span className="text-[10px] uppercase font-bold">Speed</span>
              </div>
              <div className="flex gap-1 items-center">
                <span className="bg-white/10 px-1.5 py-1 rounded text-xs text-white">A/D</span>
                <span className="text-[10px] uppercase font-bold">Steer</span>
              </div>
            </div>
          </div>

          {/* Mobile Touch Controls */}
          <AnimatePresence>
            {(isTouchDevice || true) && ( // Forced true for mobile-only feel
              <div className="absolute inset-0 pointer-events-none select-none">
                {/* Visual Speedometer */}
                <div className="absolute top-20 left-1/2 -translate-x-1/2 px-4 py-2 bg-black/40 backdrop-blur-md rounded-full border border-white/10 flex items-center gap-3">
                   <div className="h-1 w-24 bg-white/10 rounded-full overflow-hidden">
                      <motion.div 
                        animate={{ width: `${Math.min(100, (Math.abs(carRef.current.speed || 0) / 12) * 100)}%` }}
                        className="h-full bg-white transition-all duration-75"
                      />
                   </div>
                   <span className="text-[10px] font-mono font-bold text-white tracking-widest uppercase">
                    {Math.round(Math.abs(carRef.current.speed || 0) * 10)} KM/H
                   </span>
                </div>

                {/* Left Side: Joystick */}
                <div className="absolute bottom-10 left-10 pointer-events-auto">
                  <VirtualJoystick 
                    onMove={(x, y) => {
                      joystickRef.current.x = x;
                      joystickRef.current.y = y;
                    }}
                  />
                </div>

                  <div className="flex flex-col gap-6 items-center pointer-events-auto">
                    {/* Missile Action */}
                    <div className="flex flex-col items-center gap-2">
                      <motion.button 
                        whileTap={{ scale: 0.9 }}
                        disabled={missileCooldown > 0}
                        onClick={fireMissile}
                        className={`w-20 h-20 rounded-full flex items-center justify-center text-white shadow-2xl relative overflow-hidden bg-red-600/20 border-2 border-red-600/40 transition-all ${missileCooldown > 0 ? 'opacity-50 grayscale' : 'opacity-100 hover:border-red-500/80 active:scale-95'}`}
                      >
                        <Crosshair className={`w-9 h-9 ${missileCooldown > 0 ? 'opacity-20' : 'text-red-500 animate-pulse'}`} />
                        {missileCooldown > 0 && (
                          <motion.div 
                            className="absolute inset-0 bg-black/60 origin-bottom"
                            initial={{ scaleY: 1 }}
                            animate={{ scaleY: 0 }}
                            transition={{ duration: missileCooldown, ease: 'linear' }}
                          />
                        )}
                      </motion.button>
                      <span className="text-[10px] font-black text-red-500/50 uppercase tracking-widest">{missileCooldown > 0 ? 'RELOADING' : 'READY'}</span>
                    </div>

                    <motion.button 
                      whileTap={{ scale: 0.9 }}
                      onPointerDown={() => {
                        isBoostActive.current = true;
                        // For visuals and sync
                        if (!isSinglePlayer) {
                          socket.emit('update-state', { ...carRef.current, isBoosting: true });
                        }
                      }}
                      onPointerUp={() => isBoostActive.current = false}
                      onPointerLeave={() => isBoostActive.current = false}
                      className="w-20 h-20 bg-green-500/20 active:bg-green-500/40 border-2 border-green-500/50 rounded-full flex flex-col items-center justify-center text-white shadow-2xl"
                    >
                      <div className="relative">
                        <ChevronsUp className="w-10 h-10 text-green-500" />
                        <motion.div 
                          animate={{ opacity: [0.2, 0.5, 0.2], scale: [1, 1.2, 1] }}
                          transition={{ repeat: Infinity, duration: 1 }}
                          className="absolute inset-0 bg-green-500 blur-xl -z-10"
                        />
                      </div>
                      <span className="text-[10px] font-black tracking-widest uppercase text-green-500">BOOST</span>
                    </motion.button>

                    {/* Main Drive Button */}
                    <motion.button 
                      whileTap={{ scale: 0.95 }}
                      onPointerDown={() => touchKeysRef.current['up'] = true}
                      onPointerUp={() => touchKeysRef.current['up'] = false}
                      onPointerLeave={() => touchKeysRef.current['up'] = false}
                      className="w-28 h-28 bg-white text-black rounded-full flex items-center justify-center font-black text-2xl shadow-2xl shadow-white/20"
                    >
                      GAS
                    </motion.button>
                </div>
              </div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

function getContrastColor(hexcolor: string) {
  const r = parseInt(hexcolor.substring(1, 3), 16);
  const g = parseInt(hexcolor.substring(3, 5), 16);
  const b = parseInt(hexcolor.substring(5, 7), 16);
  const yiq = ((r * 299) + (g * 587) + (b * 114)) / 1000;
  return (yiq >= 128) ? 'black' : 'white';
}

// --- Main App ---

export default function App() {
  const [session, setSession] = useState<{ roomId: string; name: string; color: string; isSinglePlayer?: boolean; difficulty?: 'easy' | 'pro' | 'legend' } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [invite, setInvite] = useState<Invite | null>(null);
  const [name, setName] = useState('Driver ' + Math.floor(Math.random() * 1000));
  const [color, setColor] = useState('#' + Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0'));
  const [avatar, setAvatar] = useState<string | null>(null);
  const [isSocketConnected, setIsSocketConnected] = useState(false);
  
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    // Automatically connect to the app's own server
    socketRef.current = io(window.location.origin, {
      transports: ['websocket'],
      reconnection: true,
    });

    socketRef.current.on('connect', () => setIsSocketConnected(true));
    socketRef.current.on('disconnect', () => setIsSocketConnected(false));
    socketRef.current.on('connect_error', () => setIsSocketConnected(false));

    socketRef.current.on('room-error', (msg: string) => {
      setError(msg);
      setSession(null);
    });

    socketRef.current.on('invite-received', (inv: Invite) => {
      setInvite(inv);
      setTimeout(() => setInvite(prev => prev?.roomId === inv.roomId ? null : prev), 10000);
    });

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, []);

  const handleJoin = (roomId: string) => {
    const cleanRoomId = roomId.trim().toUpperCase();
    if (!cleanRoomId || !socketRef.current) return;

    setError(null);
    setInvite(null);
    socketRef.current.emit('join-room', { roomId: cleanRoomId, name, color, avatar });
    setSession({ roomId: cleanRoomId, name, color, isSinglePlayer: false });
  };

  const startSinglePlayer = (difficulty: 'easy' | 'pro' | 'legend') => {
    setSession({ 
      roomId: 'SOLO-' + nanoid(4).toUpperCase(), 
      name, 
      color, 
      isSinglePlayer: true,
      difficulty 
    });
  };

  const acceptInvite = () => {
    if (invite) {
      handleJoin(invite.roomId);
    }
  };

  return (
    <div className="bg-[#050505] min-h-screen selection:bg-white selection:text-black">
      {/* Global Error Toast */}
      {error && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] bg-red-500 text-white px-6 py-3 rounded-2xl text-sm font-bold shadow-2xl flex items-center gap-3 border border-white/20 animate-bounce">
          <ShieldAlert className="w-4 h-4" />
          {error}
          <button onClick={() => setError(null)} className="ml-2 w-6 h-6 flex items-center justify-center rounded-full bg-black/20 hover:bg-black/40 transition-colors">×</button>
        </div>
      )}

      {/* Global Invite Toast */}
      <AnimatePresence>
        {invite && !session && (
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="fixed bottom-6 right-6 z-[100] bg-[#1a1a1a] border border-white/10 p-5 rounded-2xl shadow-2xl w-full max-w-sm"
          >
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 bg-white/5 rounded-full flex items-center justify-center shrink-0">
                <Send className="w-5 h-5 text-white/60" />
              </div>
              <div className="flex-1">
                <p className="text-xs font-bold text-white/40 uppercase tracking-widest mb-1">Game Invite</p>
                <p className="text-sm">
                  <span className="font-bold text-white">{invite.from}</span> invited you to a race!
                </p>
                <div className="flex gap-2 mt-4">
                  <button 
                    onClick={acceptInvite}
                    className="flex-1 bg-white text-black text-xs font-bold py-2.5 rounded-lg hover:bg-white/90 transition-colors"
                  >
                    ACCEPT
                  </button>
                  <button 
                    onClick={() => setInvite(null)}
                    className="flex-1 bg-white/5 text-white/40 text-xs font-bold py-2.5 rounded-lg border border-white/5 hover:bg-white/10 transition-colors"
                  >
                    DECLINE
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {!session ? (
          <motion.div 
            key="lobby"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="h-full"
          >
            <Lobby 
              onJoin={handleJoin} 
              onSinglePlayer={startSinglePlayer}
              socket={socketRef.current}
              name={name}
              setName={setName}
              color={color}
              setColor={setColor}
              avatar={avatar}
              setAvatar={setAvatar}
              isConnected={isSocketConnected}
            />
          </motion.div>
        ) : (
          <motion.div 
            key="game"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="h-full"
          >
            <Game 
              roomId={session.roomId} 
              name={session.name} 
              color={session.color} 
              isSinglePlayer={session.isSinglePlayer}
              difficulty={session.difficulty}
              socket={socketRef.current!} 
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

