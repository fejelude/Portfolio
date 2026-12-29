import React,{useState,useEffect,useMemo,useRef,useReducer,useLayoutEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {Chess} from 'chess.js';
import {Board} from './ui/Board';
import {PositionEditor} from './ui/PositionEditor';
import {Engine,scoreText,whiteScore} from './engine/uci';
import {defaults,ultraFast} from './types';
import {strengthPresets} from './engine/legit';
import {initialWorkspace,workspaceReducer} from './chess/workspace';
import {pvSan,playUci,terminalMessage,validatePosition,coords} from './chess/position';
import {assessMove} from './chess/review';
import {RotateCcw,ArrowLeftRight,Undo2,Redo2} from 'lucide-react';

const thinkTimes = [
 {value:ultraFast.time,label:'Ultra-Fast · 0.1 s'},
 {value:450,label:'Quick · 0.45 s'},
 {value:3000,label:'Normal · 3 s'},
 {value:6500,label:'Deep · 6.5 s'},
 {value:18000,label:'Extra · 18 s'},
];
function savedTime(){
 try{
  const saved=Number(localStorage.getItem('feje.chess.time'));
  if(thinkTimes.some(t=>t.value===saved))return saved;
 }catch{}
 return defaults.time;
}

function restore(){
 try{
  const data=JSON.parse(localStorage.getItem('feje.chess.game'));
  if(Array.isArray(data)&&data.length&&data.every(f=>typeof f==='string'&&!validatePosition(f)))return {...initialWorkspace,fen:data.at(-1),history:data};
 }catch{}
 return initialWorkspace;
}
function transition(before,after){
 const c=new Chess(before);
 return c.moves({verbose:true}).find(m=>m.after===after);
}
function App(){
 const [state,dispatch]=useReducer(workspaceReducer,undefined,restore);
 const {fen,history}=state,editing=state.mode==='edit';
 const [flip,setFlip]=useState(false),[promotion,setPromotion]=useState(''),[future,redo]=useState([]);
 const [message,say]=useState(''),[status,report]=useState(''),[error,fail]=useState('');
 const [running,run]=useState(true),[visible,show]=useState(!document.hidden),[hint,hints]=useState(true);
 const [player,play]=useState('both'),[level,choose]=useState('stockfish'),[elo,rate]=useState(1650);
 const [speed,setSpeed]=useState(savedTime),[revision,refresh]=useState(0),[result,update]=useState(null);
 const ultra=speed===ultraFast.time;
 const engine=useMemo(()=>new Engine(),[]),previous=useRef(null),[draft,setDraft]=useState('');
 const game=useMemo(()=>new Chess(fen),[fen]),turn=game.turn(),orientation=flip?'b':'w';
 const repetition=history.filter(f=>f.split(' ').slice(0,4).join(' ')===fen.split(' ').slice(0,4).join(' ')).length>=3;
 const end=terminalMessage(fen)||(repetition?'Draw · threefold repetition':'');
 const auto=player!=='both'&&player!==turn;
 // Visibility pauses work but doesn't change the identity of a completed search.
 const search=useMemo(()=>{
  const training=level!=='stockfish'&&(auto||player==='both');
  return {fen,revision,settings:{...defaults,preset:ultra?'ultra-fast':defaults.preset,
   hash:16,time:speed,depth:speed>3000?28:22,multiPV:auto?1:defaults.multiPV,
   configuration:training?'legit':'stockfish',playingStrength:training?level:'default',customElo:elo}};
 },[fen,revision,player,auto,level,elo,speed,ultra]);
 const lines=running&&result?.search===search?result.lines:[],top=lines[0];
 const percentile=game.isCheckmate()?(turn==='w'?0:100):end||!top?50:50+49*Math.tanh(whiteScore(top,fen)/440);
 // Only reconstruct new moves. Replaying a long game on every click delays the worker.
 const prior=useRef({history:[],moves:[]});
 const moves=useMemo(()=>{
  const old=prior.current;
  return history.slice(1).map((after,i)=>
   old.history[i]===history[i]&&old.history[i+1]===after
    ? old.moves[i] : transition(history[i],after));
 },[history]);
 useLayoutEffect(()=>{prior.current={history,moves}},[history,moves]);
 const last=moves.at(-1),active=visible&&running&&!editing&&!end;
 const board=useRef(null);
 useEffect(()=>{
  const change=()=>show(!document.hidden);
  document.addEventListener('visibilitychange',change);
  return ()=>{document.removeEventListener('visibilitychange',change);engine.dispose()};
 },[]);
 useEffect(()=>{try{localStorage.setItem('feje.chess.time',String(speed))}catch{}},[speed]);
 useEffect(()=>{try{localStorage.setItem('feje.chess.game',JSON.stringify(history))}catch{}},[history]);
 useLayoutEffect(()=>{
  if(!last||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const [x,y]=coords(last.from,orientation),[a,b]=coords(last.to,orientation);
  const piece=board.current?.querySelector('[data-square="'+last.to+'"]');
  const size=board.current?.querySelector('.chessboard')?.clientWidth/8;
  piece?.animate([{transform:'translate('+(x-a)*size+'px,'+(y-b)*size+'px) scale(1.12)'},{transform:'none'}],{duration:225,easing:'cubic-bezier(.18,.8,.3,1)'});
 },[last]);
 useLayoutEffect(()=>{
  if(top)return;
  let disposed=false;
  fail('');report('');
  if(!active)return;
  engine.onError=s=>{if(!disposed)fail(s)};
  engine.onStatus=s=>{if(!disposed)report(s)};
  engine.onResult=r=>{
   if(!disposed&&r.finished&&r.fen===search.fen)update({...r,search});
  };
  engine.analyze(search.fen,search.settings).catch(e=>{if(!disposed)fail(e.message)});
  return ()=>{disposed=true;engine.cancel()};
 },[engine,search,active,top]);
 // A reply waiting for its animation can resume without sampling a new practice move.
 useLayoutEffect(()=>{
  if(!active||!auto||!top)return;
  const timer=setTimeout(()=>{if(!document.hidden)apply(top.pv[0],true)},ultra?0:230);
  return ()=>clearTimeout(timer);
 },[active,auto,top,ultra]);
 function clear(){refresh(n=>n+1);engine.cancel();previous.current=null;setPromotion('');say('');update(null)}
 function replace(fen){
  clear();redo([]);play('both');dispatch({type:'replace',manual:true,fen});
 }
 function apply(uci,computer=false){
  const move=playUci(fen,uci);
  if(!move||end){say('That move isn’t legal.');return}
  clear();redo([]);
  if(!computer&&top&&result?.finished&&level==='stockfish')previous.current={fen,top,speed};
  dispatch({type:'move',fen:move.fen});
 }
 function move(from,to){
  if(auto||promotion||end)return;
  const legal=game.moves({square:from,verbose:true}).find(m=>m.to===to);
  if(legal?.promotion){setPromotion(from+to);return}
  apply(from+to);
 }
 function load(){
  try{
   const value=draft.trim();
   if(!value)throw Error('Paste a FEN or a PGN first.');
   if(value.split(/\s/)[0].split('/').length===8){
    const invalid=validatePosition(value);if(invalid)throw Error(invalid);
    replace(value);
   }else{
    const c=new Chess();c.loadPgn(value);
    const list=c.history({verbose:true});
    if(!list.length)throw Error('No moves found in that PGN.');
    replace(list[0].before);redo(list.map(m=>m.after));
    say('Game loaded. Use Redo to step through the moves.');
   }
   setDraft('');
  }catch(e){say(e.message)}
 }
 const base=level==='stockfish'&&previous.current?.speed===speed?previous.current:null;
 const analyzing=active&&!top&&!error;
 const analysisStatus=error?'Offline':!running?'Paused':end?'':analyzing
   ? (status.startsWith('Loading')||status.startsWith('Restart')?status:'Analyzing…')
   : 'Ready'+(top?.depth?' · Depth '+top.depth:'');
 const label=end||((turn==='w'?'White':'Black')+' to move'+(game.inCheck()?' · Check':''));
 return <>
 <div className="game-title"><div><p className="eyebrow">Chess / Stockfish 19<span role="status" className="chess-thinking">{analyzing?"Analyzing…":""}</span></p><h1>ChessAssist<span>.</span></h1></div>
 <strong role="status">{editing?'Editing':label}</strong></div>
 {editing?<PositionEditor embedded detection={{fen,orientation}} onClose={()=>dispatch({type:'play'})} onConfirm={(f,o)=>{setFlip(o==='b');replace(f)}}/>:
 <div className="game" data-ultra={ultra||undefined}>
 <section ref={board}>
 <div className="play-area"><div className="meter" role="meter" aria-label="White's advantage" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percentile)} aria-valuetext={top?scoreText(top,fen):label}><div style={{height:percentile+'%',...(flip?{top:0}:{bottom:0})}}/></div>
 <Board resetKey={revision} fen={fen} orientation={orientation} onMove={!auto&&!end?move:undefined} arrow={hint&&!auto?top?.pv[0]:undefined} lastMove={last?last.from+last.to:undefined}/>
 {promotion&&<div className="promote" role="group" aria-label="Promote pawn">{['q','r','b','n'].map((p,i)=><button key={p} onClick={()=>apply(promotion+p)}>{['Queen','Rook','Bishop','Knight'][i]}</button>)}<button onClick={()=>setPromotion('')}>Cancel</button></div>}</div>
 <div className="actions">
 <button disabled={!last} onClick={()=>{clear();play('both');redo([fen,...future]);dispatch({type:'undo'})}}><Undo2/>Undo</button>
 <button disabled={!future.length} onClick={()=>{clear();play('both');dispatch({type:'move',fen:future[0]});redo(future.slice(1))}}><Redo2/>Redo</button>
 <button onClick={()=>setFlip(!flip)}><ArrowLeftRight/>Flip</button>
 <button onClick={()=>{clear();redo([]);dispatch({type:'reset'})}}><RotateCcw/>New</button></div>
 <div className="moves">{moves.map((m,i)=>m&&<span key={i}>{m.color==='w'?m.before.split(' ')[5]+'. ':''}{m.san} </span>)}</div>
 </section>
 <section className="card analysis">
 <div className="score"><strong>{end?label:top?scoreText(top,fen):'Stockfish'}</strong><span className={status.startsWith('Loading')?'busy':''}>{analysisStatus}</span></div>
 {error&&<p role="alert">{error} <button onClick={()=>{engine.reset();refresh(n=>n+1)}}>Retry</button></p>}
 <div className="fields"><label>Play as<select value={player} onChange={e=>{run(true);play(e.target.value);setPromotion('')}}><option value="both">Both sides</option><option value="w">White</option><option value="b">Black</option></select></label>
 <label>Strength<select value={level} onChange={e=>choose(e.target.value)}><option value="stockfish">Stockfish</option>{strengthPresets.filter(p=>p.id!=='default').map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label></div>
 {level==='custom'&&<label>Practice rating · {elo}<input type="range" min="400" max="2800" step="50" value={elo} onChange={e=>rate(+e.target.value)}/></label>}
 <label>Think time<select value={speed} onChange={e=>setSpeed(+e.target.value)}>{thinkTimes.map(t=><option key={t.value} value={t.value}>{t.label}</option>)}</select></label>
 <div className="row"><button onClick={()=>run(!running)}>{running?'Stop analysis':'Resume analysis'}</button><button onClick={()=>hints(!hint)}>{hint?'Hide hints':'Show hints'}</button></div>
 {hint&&!auto&&lines.map(l=><button className="line" key={l.rank} onClick={()=>apply(l.pv[0])} disabled={!!promotion}><b>{scoreText(l,fen)}{l.depth!==top.depth&&<small> · D{l.depth}</small>}</b><span>{pvSan(fen,l.pv.slice(0,6)).join(' ')}</span></button>)}
 {base?.top.depth>0&&top?.depth>0&&result.finished&&<p>{assessMove(base.fen,fen,base.top,top)}</p>}
 <button className="primary" onClick={()=>{clear();dispatch({type:'edit'})}}>Edit position</button>
 <details><summary>FEN &amp; PGN</summary><label>Current position<input readOnly value={fen} onFocus={e=>e.target.select()}/></label>
 <textarea aria-label="FEN or PGN" placeholder="Paste a position or a game here" value={draft} onChange={e=>setDraft(e.target.value)}/>
 <button onClick={load}>Load</button></details>
 <p role="status">{message}</p>
 </section>
 </div>}
 </>;
}
createRoot(document.getElementById('chess')!).render(<App/>);
