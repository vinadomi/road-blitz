import { useState, useEffect, useRef } from "react";

// ---- CONSTANTS ---------------------------------------------------------------
var ROAD_W     = 300;
var ROAD_LEFT  = 50;
var LANE_W     = ROAD_W / 3;
var CW         = 400;
var CH         = 560;
var PW         = 34;
var PH         = 56;
var PY         = CH - 110;
var EW         = 34;
var EH         = 54;
var BASE_SPEED = 4;

var CAR_COLORS = ["#EF4444","#3B82F6","#22C55E","#F59E0B","#A855F7","#EC4899","#14B8A6"];
var CAR_NAMES  = ["Red Rocket","Blue Bullet","Green Ghost","Gold Rush","Purple Haze","Pink Flash","Teal Terror"];

// Powerup definitions
var POWERUPS = {
  shield:   { color:"#60A5FA", glow:"#93C5FD", label:"SHIELD",   icon:"S", duration:300 },
  slow:     { color:"#34D399", glow:"#6EE7B7", label:"SLOW-MO",  icon:"T", duration:240 },
  cannon:   { color:"#F97316", glow:"#FCD34D", label:"CANNON",   icon:"C", duration:0   },
  spin:     { color:"#F43F5E", glow:"#FB7185", label:"SPINNING!", icon:"!", duration:50  },
};

function randInt(a,b){ return Math.floor(Math.random()*(b-a+1))+a; }
function clamp(v,a,b){ return v<a?a:v>b?b:v; }
function laneX(lane){ return ROAD_LEFT+lane*LANE_W+LANE_W/2-PW/2; }
function laneCX(lane){ return ROAD_LEFT+lane*LANE_W+LANE_W/2; }

function hexToRgb(hex){
  return [parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)];
}
function darken(hex,amt){
  var c=hexToRgb(hex);
  return "rgb("+clamp(c[0]-amt,0,255)+","+clamp(c[1]-amt,0,255)+","+clamp(c[2]-amt,0,255)+")";
}

// ---- CANVAS DRAWING ----------------------------------------------------------
function roundRect(ctx,x,y,w,h,r){
  ctx.beginPath();
  ctx.moveTo(x+r,y);
  ctx.lineTo(x+w-r,y);
  ctx.quadraticCurveTo(x+w,y,x+w,y+r);
  ctx.lineTo(x+w,y+h-r);
  ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  ctx.lineTo(x+r,y+h);
  ctx.quadraticCurveTo(x,y+h,x,y+h-r);
  ctx.lineTo(x,y+r);
  ctx.quadraticCurveTo(x,y,x+r,y);
  ctx.closePath();
}

function drawCar(ctx,x,y,w,h,color,flipped){
  ctx.save();
  if(flipped){
    ctx.translate(x+w/2,y+h/2);
    ctx.scale(1,-1);
    ctx.translate(-(x+w/2),-(y+h/2));
  }
  // shadow
  ctx.globalAlpha=0.22; ctx.fillStyle="#000";
  ctx.beginPath(); ctx.ellipse(x+w/2,y+h-3,w/2-2,5,0,0,Math.PI*2); ctx.fill();
  ctx.globalAlpha=1;
  // body
  ctx.fillStyle=color; roundRect(ctx,x+3,y+8,w-6,h-16,5); ctx.fill();
  // roof
  ctx.fillStyle=darken(color,40); roundRect(ctx,x+6,y+14,w-12,22,4); ctx.fill();
  // windshield
  ctx.fillStyle="#a8d8f0"; ctx.globalAlpha=0.85;
  roundRect(ctx,x+7,y+15,w-14,10,3); ctx.fill(); ctx.globalAlpha=1;
  // rear window
  ctx.fillStyle="#a8d8f0"; ctx.globalAlpha=0.6;
  roundRect(ctx,x+7,y+27,w-14,8,3); ctx.fill(); ctx.globalAlpha=1;
  // headlights
  ctx.fillStyle="#FBBF24";
  roundRect(ctx,x+4,y+6,8,5,2); ctx.fill();
  roundRect(ctx,x+w-12,y+6,8,5,2); ctx.fill();
  // taillights
  ctx.fillStyle="#EF4444"; ctx.globalAlpha=0.9;
  roundRect(ctx,x+4,y+h-12,8,5,2); ctx.fill();
  roundRect(ctx,x+w-12,y+h-12,8,5,2); ctx.fill();
  ctx.globalAlpha=1;
  // wheels
  ctx.fillStyle="#111827";
  roundRect(ctx,x-1,y+10,6,12,3); ctx.fill();
  roundRect(ctx,x+w-5,y+10,6,12,3); ctx.fill();
  roundRect(ctx,x-1,y+h-24,6,12,3); ctx.fill();
  roundRect(ctx,x+w-5,y+h-24,6,12,3); ctx.fill();
  // shine
  ctx.fillStyle="rgba(255,255,255,0.11)";
  roundRect(ctx,x+w/2-2,y+8,4,h-16,2); ctx.fill();
  ctx.restore();
}

function drawPowerup(ctx,pu,tick){
  var cx=laneCX(pu.lane);
  var cy=pu.y;
  var def=POWERUPS[pu.type];
  var pulse=0.85+Math.sin(tick*0.12)*0.15;
  var r=18*pulse;

  // glow
  var grad=ctx.createRadialGradient(cx,cy,2,cx,cy,r+10);
  grad.addColorStop(0,def.glow+"99");
  grad.addColorStop(1,"transparent");
  ctx.fillStyle=grad;
  ctx.beginPath(); ctx.arc(cx,cy,r+10,0,Math.PI*2); ctx.fill();

  // spinning hexagon
  ctx.save();
  ctx.translate(cx,cy);
  ctx.rotate(tick*0.04);
  ctx.fillStyle=def.color;
  ctx.strokeStyle=def.glow;
  ctx.lineWidth=2;
  ctx.beginPath();
  for(var i=0;i<6;i++){
    var a=i/6*Math.PI*2-Math.PI/6;
    if(i===0) ctx.moveTo(Math.cos(a)*r,Math.sin(a)*r);
    else ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // icon letter
  ctx.fillStyle="#fff";
  ctx.font="bold 13px 'Courier New',monospace";
  ctx.textAlign="center";
  ctx.textBaseline="middle";
  ctx.fillText(def.icon,cx,cy);
}

function drawBullet(ctx,b){
  // rocket shape
  ctx.save();
  ctx.translate(b.x,b.y);
  // body
  ctx.fillStyle="#FCD34D";
  roundRect(ctx,-4,-12,8,20,3); ctx.fill();
  // tip
  ctx.fillStyle="#F97316";
  ctx.beginPath();
  ctx.moveTo(-4,-12); ctx.lineTo(4,-12); ctx.lineTo(0,-22);
  ctx.closePath(); ctx.fill();
  // exhaust
  ctx.fillStyle="#EF4444"; ctx.globalAlpha=0.7;
  ctx.beginPath(); ctx.arc(0,10,5,0,Math.PI*2); ctx.fill();
  ctx.globalAlpha=1;
  ctx.restore();
}

function drawExplosion(ctx,ex){
  var prog=ex.frame/ex.maxFrame;
  var r=40*prog;
  ctx.save();
  ctx.globalAlpha=(1-prog)*0.9;
  var g=ctx.createRadialGradient(ex.x,ex.y,0,ex.x,ex.y,r);
  g.addColorStop(0,"#FCD34D");
  g.addColorStop(0.4,"#F97316");
  g.addColorStop(1,"transparent");
  ctx.fillStyle=g;
  ctx.beginPath(); ctx.arc(ex.x,ex.y,r,0,Math.PI*2); ctx.fill();
  ctx.globalAlpha=1;
  ctx.restore();
}

function drawCone(ctx,x,y,tick){
  var cx=x, cy=y;
  // subtle wobble
  var wobble=Math.sin(tick*0.08+x)*1.2;
  ctx.save();
  ctx.translate(cx,cy+wobble);

  // shadow
  ctx.globalAlpha=0.3; ctx.fillStyle="#000";
  ctx.beginPath(); ctx.ellipse(0,14,10,4,0,0,Math.PI*2); ctx.fill();
  ctx.globalAlpha=1;

  // orange cone body
  ctx.fillStyle="#F97316";
  ctx.beginPath();
  ctx.moveTo(0,-18);
  ctx.lineTo(-11,14);
  ctx.lineTo(11,14);
  ctx.closePath();
  ctx.fill();

  // white stripes
  ctx.fillStyle="#fff";
  ctx.globalAlpha=0.85;
  // lower stripe
  ctx.beginPath();
  ctx.moveTo(-9,8); ctx.lineTo(9,8); ctx.lineTo(8,14); ctx.lineTo(-8,14); ctx.closePath(); ctx.fill();
  // upper stripe
  ctx.beginPath();
  ctx.moveTo(-5,-2); ctx.lineTo(5,-2); ctx.lineTo(4,4); ctx.lineTo(-4,4); ctx.closePath(); ctx.fill();
  ctx.globalAlpha=1;

  // base rectangle
  ctx.fillStyle="#78350F";
  roundRect(ctx,-12,13,24,5,2); ctx.fill();

  ctx.restore();
}

function drawPothole(ctx,x,y,tick){
  var cx=x, cy=y;
  var pulse=0.92+Math.sin(tick*0.1+y*0.05)*0.08;

  ctx.save();
  ctx.translate(cx,cy);

  // outer crack ring
  ctx.strokeStyle="rgba(0,0,0,0.5)";
  ctx.lineWidth=2;
  ctx.beginPath();
  ctx.ellipse(0,0,18*pulse,12*pulse,0,0,Math.PI*2);
  ctx.stroke();

  // dark pit
  var grad=ctx.createRadialGradient(0,0,2,0,0,16*pulse);
  grad.addColorStop(0,"#000");
  grad.addColorStop(0.5,"#1C1917");
  grad.addColorStop(1,"#292524");
  ctx.fillStyle=grad;
  ctx.beginPath();
  ctx.ellipse(0,0,16*pulse,10*pulse,0,0,Math.PI*2);
  ctx.fill();

  // crack lines
  ctx.strokeStyle="rgba(0,0,0,0.8)";
  ctx.lineWidth=1.5;
  var cracks=[[0,-10,5,0],[0,-10,-6,2],[5,0,10,8],[-6,2,-10,9],[10,8,4,12],[-10,9,-5,13]];
  for(var ci=0;ci<cracks.length;ci++){
    var cr=cracks[ci];
    ctx.beginPath();
    ctx.moveTo(cr[0]*pulse,cr[1]*pulse);
    ctx.lineTo(cr[2]*pulse,cr[3]*pulse);
    ctx.stroke();
  }

  // warning yellow dots around rim
  ctx.fillStyle="#FCD34D";
  ctx.globalAlpha=0.7;
  for(var di=0;di<6;di++){
    var a=di/6*Math.PI*2;
    ctx.beginPath();
    ctx.arc(Math.cos(a)*18*pulse,Math.sin(a)*11*pulse,2,0,Math.PI*2);
    ctx.fill();
  }
  ctx.globalAlpha=1;
  ctx.restore();
}

function drawShieldAura(ctx,px,tick){
  var cx=px+PW/2;
  var cy=PY+PH/2;
  var r=34+Math.sin(tick*0.15)*4;
  var grad=ctx.createRadialGradient(cx,cy,r-8,cx,cy,r+6);
  grad.addColorStop(0,"rgba(96,165,250,0.0)");
  grad.addColorStop(0.6,"rgba(96,165,250,0.35)");
  grad.addColorStop(1,"rgba(147,197,253,0.6)");
  ctx.strokeStyle="rgba(147,197,253,0.9)";
  ctx.lineWidth=3;
  ctx.fillStyle=grad;
  ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2);
  ctx.fill(); ctx.stroke();
}

function drawSlowOverlay(ctx,slowTimer){
  if(slowTimer<=0) return;
  var alpha=clamp(slowTimer/30,0,1)*0.18;
  ctx.fillStyle="rgba(52,211,153,"+alpha+")";
  ctx.fillRect(0,0,CW,CH);
  // wavy lines on road
  ctx.strokeStyle="rgba(52,211,153,0.25)";
  ctx.lineWidth=2;
  for(var i=0;i<6;i++){
    ctx.beginPath();
    ctx.moveTo(ROAD_LEFT,80+i*80);
    ctx.bezierCurveTo(ROAD_LEFT+50,70+i*80,ROAD_LEFT+250,90+i*80,ROAD_LEFT+ROAD_W,80+i*80);
    ctx.stroke();
  }
}

function drawScene(ctx,gs,playerColor,tick){
  var offset=gs.offset;

  // grass
  ctx.fillStyle="#166534";
  ctx.fillRect(0,0,ROAD_LEFT,CH);
  ctx.fillRect(ROAD_LEFT+ROAD_W,0,CW-(ROAD_LEFT+ROAD_W),CH);
  var gS=48,gOff=offset%(gS*2);
  ctx.fillStyle="#15803d";
  for(var gy=-gS*2+gOff;gy<CH+gS;gy+=gS*2){
    ctx.fillRect(0,gy,ROAD_LEFT,gS);
    ctx.fillRect(ROAD_LEFT+ROAD_W,gy,CW-(ROAD_LEFT+ROAD_W),gS);
  }

  // road
  ctx.fillStyle= gs.slowTimer>0 ? "#2d3f4a" : "#374151";
  ctx.fillRect(ROAD_LEFT,0,ROAD_W,CH);

  // edges
  ctx.fillStyle="#fff";
  ctx.fillRect(ROAD_LEFT,0,5,CH);
  ctx.fillRect(ROAD_LEFT+ROAD_W-5,0,5,CH);

  // lane dashes
  var dH=38,dGap=38,period=dH+dGap,dOff=offset%period;
  ctx.fillStyle="rgba(200,200,200,0.5)";
  for(var ln=1;ln<=2;ln++){
    var lx=ROAD_LEFT+ln*LANE_W-2;
    for(var dy=-period+dOff;dy<CH+dH;dy+=period) ctx.fillRect(lx,dy,4,dH);
  }

  // powerups
  for(var pi=0;pi<gs.powerups.length;pi++) drawPowerup(ctx,gs.powerups[pi],tick);

  // blockers
  for(var bli=0;bli<gs.blockers.length;bli++){
    var bl=gs.blockers[bli];
    if(bl.type==="cone")    drawCone(ctx,bl.cx,bl.y,tick);
    else                    drawPothole(ctx,bl.cx,bl.y,tick);
  }

  // explosions
  for(var ei=0;ei<gs.explosions.length;ei++) drawExplosion(ctx,gs.explosions[ei]);

  // enemies
  for(var i=0;i<gs.enemies.length;i++) drawCar(ctx,gs.enemies[i].x,gs.enemies[i].y,EW,EH,gs.enemies[i].color,true);

  // bullets
  for(var bi=0;bi<gs.bullets.length;bi++) drawBullet(ctx,gs.bullets[bi]);

  // shield aura
  if(gs.shieldTimer>0) drawShieldAura(ctx,gs.player.x,tick);

  // player
  var showPlayer=true;
  if(gs.invincible>0 && Math.floor(gs.invincible/6)%2===0) showPlayer=false;
  if(showPlayer){
    ctx.save();
    if(gs.spinTimer>0){
      var spinAngle=(gs.spinTimer/50)*Math.PI*4*(gs.spinTimer%2===0?1:-1)*0.15;
      var spx=gs.player.x+PW/2, spy=PY+PH/2;
      ctx.translate(spx,spy);
      ctx.rotate(spinAngle);
      ctx.translate(-spx,-spy);
    }
    drawCar(ctx,gs.player.x,PY,PW,PH,playerColor,false);
    ctx.restore();
  }

  // slow overlay
  drawSlowOverlay(ctx,gs.slowTimer);

  // crash flash
  if(gs.flash>0){
    ctx.fillStyle="rgba(255,0,0,"+(gs.flash/18*0.4)+")";
    ctx.fillRect(0,0,CW,CH);
  }

  // cannon ready flash on road edge
  if(gs.cannonReady){
    var cPulse=Math.sin(tick*0.25)*0.5+0.5;
    ctx.fillStyle="rgba(249,115,22,"+cPulse*0.6+")";
    ctx.fillRect(ROAD_LEFT,0,5,CH);
    ctx.fillRect(ROAD_LEFT+ROAD_W-5,0,5,CH);
  }
}

// ---- HUD ---------------------------------------------------------------------
function HUD(props){
  var score=props.score, speed=props.speed, lives=props.lives;
  var best=props.best, color=props.color, powerup=props.powerup;
  var kmh=Math.round(100+speed*18);
  var def=powerup ? POWERUPS[powerup.type] : null;

  return (
    <div style={{display:"flex",flexDirection:"column",gap:8,
      fontFamily:"'Orbitron','Courier New',monospace",color:"#fff",width:112}}>

      <div style={{background:"#0f172a",borderRadius:10,padding:"9px 11px",border:"1px solid #1e293b"}}>
        <div style={{fontSize:9,color:"#6B7280",letterSpacing:2,marginBottom:2}}>SPEED</div>
        <div style={{fontSize:26,fontWeight:900,color:"#F59E0B",lineHeight:1}}>{kmh}</div>
        <div style={{fontSize:9,color:"#6B7280",marginBottom:5}}>km/h</div>
        <div style={{background:"#1e293b",borderRadius:3,height:5,overflow:"hidden"}}>
          <div style={{width:clamp((speed-BASE_SPEED)/(12-BASE_SPEED)*100,0,100)+"%",height:"100%",
            background:"linear-gradient(90deg,#22C55E,#F59E0B,#EF4444)",transition:"width 0.2s"}}/>
        </div>
      </div>

      <div style={{background:"#0f172a",borderRadius:10,padding:"9px 11px",border:"1px solid #1e293b"}}>
        <div style={{fontSize:9,color:"#6B7280",letterSpacing:2,marginBottom:2}}>SCORE</div>
        <div style={{fontSize:20,fontWeight:900}}>{Math.floor(score)}</div>
      </div>

      <div style={{background:"#0f172a",borderRadius:10,padding:"9px 11px",border:"1px solid #1e293b"}}>
        <div style={{fontSize:9,color:"#6B7280",letterSpacing:2,marginBottom:2}}>BEST</div>
        <div style={{fontSize:16,fontWeight:900,color:"#A78BFA"}}>{Math.floor(best)}</div>
      </div>

      <div style={{background:"#0f172a",borderRadius:10,padding:"9px 11px",border:"1px solid #1e293b"}}>
        <div style={{fontSize:9,color:"#6B7280",letterSpacing:2,marginBottom:5}}>LIVES</div>
        <div style={{display:"flex",gap:3}}>
          {[0,1,2].map(function(i){
            return <div key={i} style={{width:8,height:14,borderRadius:2,
              background:i<lives?color:"#1e293b",border:"1px solid #374151"}}/>;
          })}
        </div>
      </div>

      {/* Active powerup display */}
      <div style={{background:"#0f172a",borderRadius:10,padding:"9px 11px",
        border:"1px solid "+(def?def.color:"#1e293b"),
        boxShadow:def?"0 0 12px "+def.color+"44":"none",
        minHeight:64,transition:"border-color 0.2s"}}>
        <div style={{fontSize:9,color:"#6B7280",letterSpacing:2,marginBottom:5}}>POWER-UP</div>
        {def ? (
          <div>
            <div style={{fontSize:11,fontWeight:900,color:def.color,marginBottom:4}}>{def.label}</div>
            {powerup.timer>0 && (
              <div style={{background:"#1e293b",borderRadius:3,height:5,overflow:"hidden"}}>
                <div style={{width:(powerup.timer/def.duration*100)+"%",height:"100%",
                  background:def.color,transition:"width 0.1s"}}/>
              </div>
            )}
            {powerup.type==="cannon" && (
              <div style={{fontSize:9,color:def.color,marginTop:4}}>
                {powerup.ammo} shots left
              </div>
            )}
          </div>
        ) : (
          <div style={{fontSize:9,color:"#374151"}}>none</div>
        )}
      </div>

      <div style={{background:"#0f172a",borderRadius:10,padding:"9px 11px",border:"1px solid #1e293b"}}>
        <div style={{fontSize:9,color:"#6B7280",letterSpacing:2,marginBottom:5}}>KEYS</div>
        {[["L/R","steer"],["Up","accel"],["Dn","brake"],["Space","fire"]].map(function(row){
          return (
            <div key={row[0]} style={{display:"flex",justifyContent:"space-between",
              fontSize:8,color:"#9CA3AF",marginBottom:2}}>
              <span style={{background:"#1e293b",borderRadius:2,padding:"1px 4px"}}>{row[0]}</span>
              <span>{row[1]}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---- MOBILE BUTTON -----------------------------------------------------------
function MobileBtn(props){
  var label=props.label,onPress=props.onPress,onRelease=props.onRelease||function(){};
  var wide=props.wide,color=props.color;
  return (
    <button
      onPointerDown={function(e){e.preventDefault();onPress();}}
      onPointerUp={function(e){e.preventDefault();onRelease();}}
      onPointerLeave={function(e){e.preventDefault();onRelease();}}
      style={{background:color?"rgba(249,115,22,0.25)":"#1e293b",
        border:"1px solid "+(color||"#374151"),borderRadius:10,
        color:color||"#fff",fontSize:16,width:wide?110:58,height:50,
        cursor:"pointer",userSelect:"none",WebkitUserSelect:"none",
        display:"flex",alignItems:"center",justifyContent:"center",
        touchAction:"none",fontFamily:"monospace",flexShrink:0,fontWeight:700}}>
      {label}
    </button>
  );
}

// ---- START SCREEN ------------------------------------------------------------
function StartScreen(props){
  var onStart=props.onStart,best=props.best,selectedCar=props.selectedCar,onPick=props.onPick;
  return (
    <div style={{minHeight:"100vh",background:"#030712",display:"flex",flexDirection:"column",
      alignItems:"center",justifyContent:"center",fontFamily:"'Orbitron','Courier New',monospace",
      color:"#fff",padding:24}}>
      <link href="https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700;900&display=swap" rel="stylesheet"/>
      <div style={{fontSize:11,color:"#F59E0B",letterSpacing:6,marginBottom:5}}>ARCADE</div>
      <div style={{fontSize:46,fontWeight:900,letterSpacing:-2,marginBottom:4,
        background:"linear-gradient(135deg,#F59E0B,#EF4444)",WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent"}}>
        ROAD BLITZ
      </div>
      <div style={{fontSize:10,color:"#6B7280",letterSpacing:3,marginBottom:6}}>DODGE * BLAST * SURVIVE</div>

      {/* Powerup legend */}
      <div style={{display:"flex",gap:12,marginBottom:24}}>
        {Object.keys(POWERUPS).map(function(k){
          var d=POWERUPS[k];
          return (
            <div key={k} style={{textAlign:"center",background:"#0f172a",borderRadius:8,padding:"8px 10px",
              border:"1px solid "+d.color}}>
              <div style={{width:28,height:28,borderRadius:6,background:d.color,margin:"0 auto 5px",
                display:"flex",alignItems:"center",justifyContent:"center",
                fontSize:14,fontWeight:900,color:"#fff"}}>{d.icon}</div>
              <div style={{fontSize:8,color:d.color,letterSpacing:1}}>{d.label}</div>
            </div>
          );
        })}
      </div>

      {best>0 && (
        <div style={{background:"#1e293b",borderRadius:8,padding:"6px 18px",marginBottom:20,
          fontSize:11,color:"#A78BFA",letterSpacing:2}}>BEST: {Math.floor(best)}</div>
      )}

      <div style={{marginBottom:28}}>
        <div style={{fontSize:9,color:"#6B7280",letterSpacing:3,textAlign:"center",marginBottom:10}}>PICK YOUR CAR</div>
        <div style={{display:"flex",gap:7,flexWrap:"wrap",justifyContent:"center"}}>
          {CAR_COLORS.map(function(color,i){
            var sel=selectedCar===i;
            return (
              <button key={i} onClick={function(){onPick(i);}}
                style={{background:sel?"#1e293b":"#0f172a",border:"2px solid "+(sel?color:"#374151"),
                  borderRadius:10,padding:"7px 9px",cursor:"pointer",
                  display:"flex",flexDirection:"column",alignItems:"center",gap:4,
                  boxShadow:sel?"0 0 12px "+color+"55":"none"}}>
                <canvas width={24} height={40} ref={function(c){
                  if(!c) return;
                  var ctx=c.getContext("2d");
                  ctx.clearRect(0,0,24,40);
                  if(ctx.roundRect===undefined){
                    ctx.roundRect=function(x,y,w,h,r){roundRect(ctx,x,y,w,h,r);};
                  }
                  drawCar(ctx,0,0,24,40,color,false);
                }}/>
                <div style={{fontSize:6,color:sel?color:"#6B7280",letterSpacing:1}}>
                  {CAR_NAMES[i].split(" ")[0].toUpperCase()}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <button onClick={onStart}
        style={{background:"linear-gradient(135deg,#F59E0B,#EF4444)",border:"none",borderRadius:12,
          padding:"14px 48px",fontSize:17,fontWeight:900,color:"#fff",cursor:"pointer",
          letterSpacing:3,fontFamily:"'Orbitron','Courier New',monospace",
          boxShadow:"0 4px 24px rgba(245,158,11,0.4)"}}>
        START ENGINE
      </button>
      <div style={{marginTop:14,fontSize:8,color:"#374151",letterSpacing:2}}>ARROW KEYS + SPACE TO FIRE</div>
    </div>
  );
}

// ---- GAME OVER ---------------------------------------------------------------
function GameOverScreen(props){
  var score=props.score,best=props.best,onRetry=props.onRetry,onMenu=props.onMenu;
  var isNew=Math.floor(score)>=Math.floor(best);
  return (
    <div style={{minHeight:"100vh",background:"#030712",display:"flex",flexDirection:"column",
      alignItems:"center",justifyContent:"center",
      fontFamily:"'Orbitron','Courier New',monospace",color:"#fff",padding:24}}>
      <link href="https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700;900&display=swap" rel="stylesheet"/>
      <div style={{fontSize:32,fontWeight:900,color:"#EF4444",letterSpacing:2,marginBottom:4}}>CRASH!</div>
      <div style={{fontSize:11,color:"#6B7280",letterSpacing:3,marginBottom:28}}>GAME OVER</div>
      <div style={{display:"flex",gap:14,marginBottom:32}}>
        <div style={{background:"#0f172a",borderRadius:12,padding:"16px 22px",textAlign:"center",border:"1px solid #1e293b"}}>
          <div style={{fontSize:9,color:"#6B7280",letterSpacing:2,marginBottom:4}}>SCORE</div>
          <div style={{fontSize:30,fontWeight:900}}>{Math.floor(score)}</div>
        </div>
        <div style={{background:"#0f172a",borderRadius:12,padding:"16px 22px",textAlign:"center",
          border:"1px solid "+(isNew?"#F59E0B":"#1e293b")}}>
          <div style={{fontSize:9,color:isNew?"#F59E0B":"#6B7280",letterSpacing:2,marginBottom:4}}>
            {isNew?"NEW BEST!":"BEST"}
          </div>
          <div style={{fontSize:30,fontWeight:900,color:isNew?"#F59E0B":"#A78BFA"}}>{Math.floor(best)}</div>
        </div>
      </div>
      <div style={{display:"flex",gap:10}}>
        <button onClick={onRetry}
          style={{background:"linear-gradient(135deg,#F59E0B,#EF4444)",border:"none",borderRadius:10,
            padding:"12px 30px",fontSize:14,fontWeight:900,color:"#fff",cursor:"pointer",
            letterSpacing:2,fontFamily:"'Orbitron','Courier New',monospace"}}>RETRY</button>
        <button onClick={onMenu}
          style={{background:"#1e293b",border:"1px solid #374151",borderRadius:10,
            padding:"12px 22px",fontSize:12,fontWeight:700,color:"#9CA3AF",cursor:"pointer",
            letterSpacing:1,fontFamily:"'Orbitron','Courier New',monospace"}}>MENU</button>
      </div>
    </div>
  );
}

// ---- MAIN APP ----------------------------------------------------------------
export default function App(){
  var [screen,      setScreen]      = useState("start");
  var [selectedCar, setSelectedCar] = useState(0);
  var [best,        setBest]        = useState(0);
  var [finalScore,  setFinalScore]  = useState(0);
  var [hudData,     setHudData]     = useState({score:0,speed:BASE_SPEED,lives:3,powerup:null});

  var canvasRef = useRef(null);
  var gsRef     = useRef(null);
  var rafRef    = useRef(null);
  var keysRef   = useRef({left:false,right:false,up:false,down:false,fire:false});
  var keyConsRef= useRef({left:false,right:false,fire:false});
  var tickRef   = useRef(0);

  function makeGame(){
    return {
      player:      {x:laneX(1),targetX:laneX(1),lane:1},
      enemies:     [],
      powerups:    [],
      bullets:     [],
      explosions:  [],
      blockers:    [],
      offset:      0,
      score:       0,
      speed:       BASE_SPEED,
      lives:       3,
      flash:       0,
      invincible:  0,
      shieldTimer: 0,
      slowTimer:   0,
      spinTimer:   0,
      cannonReady: false,
      cannonAmmo:  0,
      spawnTimer:  60,
      puSpawnTimer:180,
      blSpawnTimer:120,
      running:     true,
    };
  }

  function startGame(){
    gsRef.current=makeGame();
    keyConsRef.current={left:false,right:false,fire:false};
    keysRef.current={left:false,right:false,up:false,down:false,fire:false};
    tickRef.current=0;
    setHudData({score:0,speed:BASE_SPEED,lives:3,powerup:null});
    setScreen("game");
  }

  // Keyboard
  useEffect(function(){
    if(screen!=="game") return;
    function dn(e){
      if(e.key==="ArrowLeft")  {e.preventDefault();keysRef.current.left =true;}
      if(e.key==="ArrowRight") {e.preventDefault();keysRef.current.right=true;}
      if(e.key==="ArrowUp")    {e.preventDefault();keysRef.current.up   =true;}
      if(e.key==="ArrowDown")  {e.preventDefault();keysRef.current.down =true;}
      if(e.key===" ")          {e.preventDefault();keysRef.current.fire =true;}
    }
    function up(e){
      if(e.key==="ArrowLeft")  {keysRef.current.left =false;keyConsRef.current.left =false;}
      if(e.key==="ArrowRight") {keysRef.current.right=false;keyConsRef.current.right=false;}
      if(e.key==="ArrowUp")    keysRef.current.up   =false;
      if(e.key==="ArrowDown")  keysRef.current.down =false;
      if(e.key===" ")          {keysRef.current.fire=false;keyConsRef.current.fire=false;}
    }
    window.addEventListener("keydown",dn);
    window.addEventListener("keyup",up);
    return function(){window.removeEventListener("keydown",dn);window.removeEventListener("keyup",up);};
  },[screen]);

  // Game loop
  useEffect(function(){
    if(screen!=="game") return;
    var canvas=canvasRef.current;
    if(!canvas) return;
    var ctx=canvas.getContext("2d");
    // polyfill
    if(ctx.roundRect===undefined){
      ctx.roundRect=function(x,y,w,h,r){roundRect(ctx,x,y,w,h,r);};
    }
    var color=CAR_COLORS[selectedCar];
    var hudTimer=0;

    function loop(){
      rafRef.current=requestAnimationFrame(loop);
      var gs=gsRef.current;
      if(!gs) return;
      tickRef.current++;
      var tick=tickRef.current;

      if(gs.running){
        var keys=keysRef.current;
        var kc  =keyConsRef.current;

        // Speed
        var effSpeed=gs.slowTimer>0 ? gs.speed*0.45 : gs.speed;
        if(keys.up)   gs.speed=clamp(gs.speed+0.07,BASE_SPEED,12);
        if(keys.down) gs.speed=clamp(gs.speed-0.07,BASE_SPEED,12);
        gs.speed=clamp(gs.speed+0.002,BASE_SPEED,12);

        // Lane change
        if(keys.left&&!kc.left&&gs.player.lane>0){
          gs.player.lane--; gs.player.targetX=laneX(gs.player.lane); kc.left=true;
        }
        if(keys.right&&!kc.right&&gs.player.lane<2){
          gs.player.lane++; gs.player.targetX=laneX(gs.player.lane); kc.right=true;
        }

        // Fire cannon
        if(keys.fire&&!kc.fire&&gs.cannonReady&&gs.cannonAmmo>0){
          gs.bullets.push({x:gs.player.x+PW/2,y:PY-10,lane:gs.player.lane});
          gs.cannonAmmo--;
          kc.fire=true;
          if(gs.cannonAmmo<=0){gs.cannonReady=false;}
        }

        // Slide
        gs.player.x+=( gs.player.targetX-gs.player.x)*0.22;

        // Scroll
        gs.offset+=effSpeed;
        gs.score +=effSpeed*0.1;

        // Spawn enemies
        gs.spawnTimer--;
        if(gs.spawnTimer<=0){
          var el=randInt(0,2);
          var espd=BASE_SPEED+gs.score/900+Math.random()*1.8;
          var ecol=CAR_COLORS[randInt(0,CAR_COLORS.length-1)];
          gs.enemies.push({x:laneX(el),y:-EH-randInt(0,60),speed:espd,color:ecol,lane:el});
          var iv=70-Math.floor(gs.score/600);
          gs.spawnTimer=clamp(iv,22,70)+randInt(0,20);
        }

        // Spawn powerups
        gs.puSpawnTimer--;
        if(gs.puSpawnTimer<=0){
          var types=Object.keys(POWERUPS);
          var pt=types[randInt(0,types.length-1)];
          var pl=randInt(0,2);
          gs.powerups.push({type:pt,lane:pl,y:-30,x:laneX(pl)});
          gs.puSpawnTimer=randInt(200,380);
        }

        // Spawn blockers (cones and potholes)
        gs.blSpawnTimer--;
        if(gs.blSpawnTimer<=0){
          var btype=Math.random()<0.55?"cone":"pothole";
          var blane=randInt(0,2);
          var bcx=laneCX(blane);
          // sometimes spawn a pair of cones side by side
          gs.blockers.push({type:btype,lane:blane,cx:bcx,y:-30});
          if(btype==="cone"&&Math.random()<0.4){
            // add a second cone in adjacent lane
            var blane2=(blane===2)?1:blane+1;
            gs.blockers.push({type:"cone",lane:blane2,cx:laneCX(blane2),y:-30});
          }
          var biv=130-Math.floor(gs.score/400);
          gs.blSpawnTimer=clamp(biv,50,130)+randInt(0,40);
        }

        // Move enemies
        var alive=[];
        for(var i=0;i<gs.enemies.length;i++){
          var en=gs.enemies[i];
          en.y+=effSpeed*0.68;
          if(en.y<CH+80) alive.push(en);
        }
        gs.enemies=alive;

        // Move powerups
        var palive=[];
        for(var pi=0;pi<gs.powerups.length;pi++){
          var pu=gs.powerups[pi];
          pu.y+=effSpeed*0.6;
          if(pu.y<CH+50) palive.push(pu);
        }
        gs.powerups=palive;

        // Move blockers and check player collision
        var blalive=[];
        for(var bmi=0;bmi<gs.blockers.length;bmi++){
          var blo=gs.blockers[bmi];
          blo.y+=effSpeed*0.62;
          if(blo.y>=CH+40) continue;  // cull
          // collision with player (only if not shielded)
          if(gs.invincible<=0){
            var bpad=blo.type==="cone"?12:16;
            var bplx=gs.player.x+8, bprx=gs.player.x+PW-8;
            var bpty=PY+8,         bpby=PY+PH-8;
            var bleft=blo.cx-bpad, bright=blo.cx+bpad;
            var btop= blo.y-bpad,  bbot=  blo.y+bpad;
            if(bplx<bright&&bprx>bleft&&bpty<bbot&&bpby>btop){
              if(blo.type==="cone"){
                // cone: spin effect - brief invincibility + score penalty + speed knock
                gs.spinTimer  =50;
                gs.flash      =14;
                gs.invincible =50;
                gs.speed      =clamp(gs.speed-1.5,BASE_SPEED,12);
              } else {
                // pothole: big slow-down, no life lost
                gs.slowTimer  =Math.max(gs.slowTimer,90);
                gs.flash      =10;
                gs.invincible =30;
              }
              continue;  // remove blocker on hit
            }
          }
          blalive.push(blo);
        }
        gs.blockers=blalive;

        // Spin timer
        if(gs.spinTimer>0) gs.spinTimer--;

        // Move bullets
        var balive=[];
        for(var bi=0;bi<gs.bullets.length;bi++){
          var bu=gs.bullets[bi];
          bu.y-=14;
          if(bu.y>-30) balive.push(bu);
        }
        gs.bullets=balive;

        // Bullet vs enemy collision
        var bkeep=[];
        for(var bk=0;bk<gs.bullets.length;bk++){
          var bt=gs.bullets[bk];
          var hit=false;
          var ekeep=[];
          for(var ek=0;ek<gs.enemies.length;ek++){
            var ee=gs.enemies[ek];
            if(!hit && bt.x>ee.x&&bt.x<ee.x+EW&&bt.y>ee.y&&bt.y<ee.y+EH){
              hit=true;
              gs.explosions.push({x:ee.x+EW/2,y:ee.y+EH/2,frame:0,maxFrame:18});
              gs.score+=50;
            } else {
              ekeep.push(ee);
            }
          }
          gs.enemies=ekeep;
          if(!hit) bkeep.push(bt);
        }
        gs.bullets=bkeep;

        // Explosions
        var exkeep=[];
        for(var xi=0;xi<gs.explosions.length;xi++){
          gs.explosions[xi].frame++;
          if(gs.explosions[xi].frame<gs.explosions[xi].maxFrame) exkeep.push(gs.explosions[xi]);
        }
        gs.explosions=exkeep;

        // Player vs powerup
        var pxc=gs.player.x+PW/2;
        var pyc=PY+PH/2;
        var pukeep=[];
        for(var pu2=0;pu2<gs.powerups.length;pu2++){
          var p2=gs.powerups[pu2];
          var pcx=laneCX(p2.lane);
          var pcy=p2.y;
          var dist=Math.sqrt((pxc-pcx)*(pxc-pcx)+(pyc-pcy)*(pyc-pcy));
          if(dist<32){
            // collect
            if(p2.type==="shield"){
              gs.shieldTimer=POWERUPS.shield.duration;
              gs.invincible =POWERUPS.shield.duration;
            } else if(p2.type==="slow"){
              gs.slowTimer=POWERUPS.slow.duration;
            } else if(p2.type==="cannon"){
              gs.cannonReady=true;
              gs.cannonAmmo =(gs.cannonAmmo||0)+5;
            }
          } else {
            pukeep.push(p2);
          }
        }
        gs.powerups=pukeep;

        // Player vs enemy collision
        if(gs.invincible<=0){
          var pad=7;
          var ppx=gs.player.x+pad, ppw=PW-pad*2;
          var ppy=PY+pad,          pph=PH-pad*2;
          for(var ci=0;ci<gs.enemies.length;ci++){
            var ce=gs.enemies[ci];
            if(ppx<ce.x+EW-pad&&ppx+ppw>ce.x+pad&&ppy<ce.y+EH-pad&&ppy+pph>ce.y+pad){
              gs.lives--;
              gs.flash=16;
              gs.invincible=80;
              gs.enemies.splice(ci,1);
              if(gs.lives<=0){
                gs.running=false;
                var sc=gs.score;
                setBest(function(prev){return Math.max(prev,sc);});
                setFinalScore(sc);
                setTimeout(function(){setScreen("gameover");},700);
              }
              break;
            }
          }
        }

        // Timers
        if(gs.flash>0)       gs.flash--;
        if(gs.invincible>0)  gs.invincible--;
        if(gs.shieldTimer>0) gs.shieldTimer--;
        if(gs.slowTimer>0)   gs.slowTimer--;

        // HUD update (every 6 frames)
        hudTimer++;
        if(hudTimer>=6){
          hudTimer=0;
          var activePowerup=null;
          if(gs.shieldTimer>0)    activePowerup={type:"shield",timer:gs.shieldTimer};
          else if(gs.slowTimer>0) activePowerup={type:"slow",  timer:gs.slowTimer};
          else if(gs.spinTimer>0) activePowerup={type:"spin",  timer:gs.spinTimer};
          else if(gs.cannonReady) activePowerup={type:"cannon",timer:0,ammo:gs.cannonAmmo};
          setHudData({score:gs.score,speed:gs.speed,lives:gs.lives,powerup:activePowerup});
        }
      }

      // Draw
      drawScene(ctx,gsRef.current,color,tick);
    }

    rafRef.current=requestAnimationFrame(loop);
    return function(){cancelAnimationFrame(rafRef.current);};
  },[screen,selectedCar]);

  // Mobile handlers
  function tapLeft(){
    var gs=gsRef.current; if(!gs||!gs.running) return;
    if(gs.player.lane>0){gs.player.lane--;gs.player.targetX=laneX(gs.player.lane);}
  }
  function tapRight(){
    var gs=gsRef.current; if(!gs||!gs.running) return;
    if(gs.player.lane<2){gs.player.lane++;gs.player.targetX=laneX(gs.player.lane);}
  }
  function tapFire(){
    var gs=gsRef.current; if(!gs||!gs.running) return;
    if(gs.cannonReady&&gs.cannonAmmo>0){
      gs.bullets.push({x:gs.player.x+PW/2,y:PY-10,lane:gs.player.lane});
      gs.cannonAmmo--;
      if(gs.cannonAmmo<=0) gs.cannonReady=false;
    }
  }
  function holdUp(on)   {keysRef.current.up  =on;}
  function holdDown(on) {keysRef.current.down=on;}

  if(screen==="start"){
    return <StartScreen onStart={startGame} best={best} selectedCar={selectedCar} onPick={setSelectedCar}/>;
  }
  if(screen==="gameover"){
    return <GameOverScreen score={finalScore} best={best} onRetry={startGame} onMenu={function(){setScreen("start");}}/>;
  }

  return (
    <div style={{minHeight:"100vh",background:"#030712",display:"flex",flexDirection:"column",
      alignItems:"center",justifyContent:"center",padding:10}}>
      <link href="https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700;900&display=swap" rel="stylesheet"/>
      <div style={{fontSize:9,color:"#F59E0B",letterSpacing:4,
        fontFamily:"'Orbitron','Courier New',monospace",marginBottom:8}}>ROAD BLITZ</div>

      <div style={{display:"flex",gap:10,alignItems:"flex-start"}}>
        <HUD score={hudData.score} speed={hudData.speed} lives={hudData.lives}
          best={best} color={CAR_COLORS[selectedCar]} powerup={hudData.powerup}/>
        <canvas ref={canvasRef} width={CW} height={CH}
          style={{borderRadius:12,display:"block",border:"2px solid #1e293b",
            boxShadow:"0 0 36px rgba(0,0,0,0.7)"}}/>
      </div>

      {/* Mobile controls */}
      <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:7,marginTop:12}}>
        <MobileBtn label="^ faster" onPress={function(){holdUp(true);}} onRelease={function(){holdUp(false);}} wide={true}/>
        <div style={{display:"flex",gap:8}}>
          <MobileBtn label="&lt; left" onPress={tapLeft} onRelease={function(){}}/>
          <MobileBtn label="FIRE" onPress={tapFire} onRelease={function(){}} color="#F97316"/>
          <MobileBtn label="right &gt;" onPress={tapRight} onRelease={function(){}}/>
        </div>
        <MobileBtn label="v brake" onPress={function(){holdDown(true);}} onRelease={function(){holdDown(false);}} wide={true}/>
      </div>
    </div>
  );
}
