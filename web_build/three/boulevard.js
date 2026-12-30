import * as THREE from '../vendor/three/three.module.min.js';
import { shopsForBlock, marquee } from '../roadside.js?v=21';
import { Batch, noise, paintTexture, sign } from './geometry.js';
import { roadZ } from './camera.js?v=46';

const sides = [-1,1], TAU = Math.PI*2;
const shopBounds=[0,.252,.424,.581,.76,1];

export function skyline(art) {
    const texture = paintTexture(3072,1536,(c,w,h)=>{
        const random=noise(303);
        const dusk=c.createLinearGradient(0,180,0,775);
        for (const [f,col] of [[0,'#030721'],[.39,'#141347'],[.67,'#492180'],[.82,'#af3986'],[.94,'#ff6767'],[1,'#ffb657']]) dusk.addColorStop(f,col);
        // Feather the original clouds into the sky above the lower rooflines.
        if (art.naturalWidth) {
            c.globalAlpha=.66;
            c.drawImage(art,538,0,542,334,w/2-996,0,1992,744);
            c.globalAlpha=1;
            const mask=c.createLinearGradient(w/2-996,0,w/2+996,0);
            for(const [p,a] of [[0,0],[.25,1],[.75,1],[1,0]]) mask.addColorStop(p,`rgba(0,0,0,${a})`);
            c.globalCompositeOperation='destination-in';
            c.fillStyle=mask;
            c.fillRect(0,0,w,h);
            c.globalCompositeOperation='screen';
        }
        c.fillStyle=dusk;
        c.fillRect(0,0,w,h);
        c.globalCompositeOperation='source-over';
        for (let i=0;i<2250;i++) {
            const x=random()*w,y=random()*590,r=random()*1.7;
            c.fillStyle=i%5?'#bbe8ff95':'#ffeadddb';
            c.fillRect(x,y,r,r);
        }
        const x=w/2, y=692;
        const glow=c.createRadialGradient(x,y,30,x,y,293);
        glow.addColorStop(0,'#ff9348ed');
        glow.addColorStop(.5,'#ff405a61');
        glow.addColorStop(1,'#ff315000');
        c.fillStyle=glow;
        c.fillRect(0,0,w,h);
        const solar=c.createLinearGradient(0,y-81,0,y+65);
        solar.addColorStop(0,'#fffacf');
        solar.addColorStop(.53,'#ffce68');
        solar.addColorStop(1,'#ff455b');
        c.save();
        c.beginPath();
        c.arc(x,y,79,0,TAU);
        c.clip();
        c.fillStyle=solar;
        c.fillRect(x-80,y-80,160,75);
        for (let i=0;i<7;i++) c.fillRect(x-80,y-3+i*13,160,11-i);
        c.restore();
        for (let layer=0;layer<2;layer++) {
            for (let left=0;left<w;) {
                const width=10+random()*42;
                const height=12+random()*(Math.min(130,Math.abs(left-x)*.49)+20)*(1-layer*.44);
                const top=784-height+layer*12;
                c.fillStyle=layer?'#46275f':'#753571';
                c.fillRect(left,top,width,800);
                if (random()>.62) c.fillRect(left+width/3,top-10,3,15);
                for(let a=left+3;a<left+width-2;a+=5) {
                    for (let b=top+4;b<790;b+=5) if(random()>.65) {
                        c.fillStyle=random()>.5?'#ffb28d':'#dd96c5';
                        c.fillRect(a,b,2,1.8);
                    }
                }
                left+=width-.5;
            }
        }
    });
    const sky=sign(texture,0,1,0,410,205);
    sky.material.fog=false;
    return sky;
}

export function palm(batch,x,z,height,random) {
    // Raised planters and low uplights anchor the trunks to the sidewalk.
    batch.box(x,.28,z,1.22,.3,1.63,0x262340);
    batch.box(x,.426,z,1.3,.086,1.7,0xb39294);
    batch.box(x,.471,z,1.14,.018,1.55,0x101732);
    batch.box(x,.343,z+.83,.96,.055,.06,0xffc483);
    for(let i=0;i<21;++i) {
        const a=i*2.4, dx=Math.cos(a), dz=Math.sin(a);
        const p=(r,y,w)=>[x+.6*r*dx-w*dz,y,z+.8*r*dz+w*dx];
        batch.triangle(p(.17,.48,-.14),p(.17,.48,.14),p(.97,.69+.24*Math.sin(i),0),
            [0x226860,0x157473,0x1b4246,0x47a899][i%4]);
    }
    const bend=(random()-.5)*2;
    let end;
    for (let i=0;i<=9;i++) {
        const t=i/9;
        const radius=.21-.083*t;
        const row=Array.from({length:7},(_,j)=>[
            x+bend*t*t+radius*Math.cos(j*TAU/7),t*height,z+radius*Math.sin(j*TAU/7)]);
        if(end) batch.join(end,row,i<3 ? 0xa24551 : i%2 ? 0x301e3c : 0x462445,true);
        end=row;
    }
    for (let j=0;j<15;j++) {
        const a=j*2.4, dx=Math.cos(a), dz=Math.sin(a), len=2.9+random()*1.9;
        const rise=1.7+(j%3)*1.38;
        const p=(t,w,droop=0)=>[x+bend+dx*len*t-dz*w, height+rise*t-3.85*t*t-droop,z+dz*len*t+dx*w];
        const tint = [0x102137,0x185357,0x0a2234,0x16454a,0x142844][j%5];
        for (let i=0;i<9;i++) {
            const t=i/9, v=(i+1)/9, w=.12+.44*Math.sin(t*3.14);
            for (const d of sides) {
                batch.quad(p(t,0),p(v,0),p(v,d*w*.53,.12),p(t,d*w*.52,.12),tint,d < 0 ? .59 : 1);
                batch.triangle(p(t,0),p(v,0),p(v+.08,d*w,.41),tint,d < 0 ? .9 : 1.39);
            }
        }
    }
}

export function lamp(b,side,z) {
    const x=side*9.56;
    b.box(x,3.39,z,.115,6.78,.115,0x393653);
    b.box(x,.65,z,.26,1.3,.26,0x28273f);
    b.box(x,3.6,z+.062,.028,6.34,.012,0xe29389);
    b.box(side*8.31,6.78,z,2.61,.093,.106,0x6d4a5b);
    b.box(side*6.98,6.76,z,1.13,.185,.566,0x332639);
    b.box(side*6.98,6.66,z,1.04,.123,.52,0xfff6b9);
}

function tower(b,x,z,h,random) {
    const w=9+random()*9;
    b.box(x,h/2,z,w,h,11,0x1a1b41);
    b.box(x,h,z,w+.2,.122,11.2,random()>.5?0x74e7ff:0xf65386);
    for(let y=7;y<h-1;y+=1.7) {
        for(let u=-w/2+1;u<w/2-1;u+=1.35) {
            if(random()>.41) b.panel(x+u,y,z+5.53,.72,.73,random()>.45?0x52589a:0xffb381);
        }
    }
}

// Storefront UVs use separate bays of the game's shop atlas. The plazas
// only need the glazed part below the awning.
function storefront(faces,side,face,front,back,h,tile,top=1,corner=false) {
    const u=shopBounds[tile], v=shopBounds[tile+1];
    const [l,r]=side<0?[front,back]:[back,front];
    function wall(x1,z1,x2,z2) {
        faces.quad([x1,.15,z1],[x2,.15,z2],[x2,h,z2],[x1,h,z1],0xffffff);
        faces.uv.push(u,0,v,0,v,top,u,0,v,top,u,top);
    }
    wall(face-side*.04,l,face-side*.04,r);
    if(corner) {
        const mid=face+side*4;
        wall(mid-3.94,front+.03,mid+3.94,front+.03);
    }
}

export function block(scene,fronts,side,near,far,index,street,signs,random,lowRise=false) {
    const b=new Batch(), faces=new Batch();
    const length=near-far, mid=(near+far)/2;
    const shops=shopsForBlock(side<0?'left':'right',index,street);
    const n=Math.max(1,Math.round(length/10));
    b.box(side*16,.076,mid,14.8,.15,length,0x27223b);
    b.box(side*8.605,.145,mid,.23,.2,length,0xae8897);
    for(let i=0;i<n;i++) {
        const depth=length/n, front=near-i*depth, back=front-depth;
        const z=(front+back)/2;
        const tile=(i+index*2+(side>0?3:0))%5;
        const neon=[0xff325c,0x36faff,0xff555a,0x538dff,0x30ffb0][tile];
        const h=5.5+random()*2.36;
        const face=side*(13+random()*1.3);
        b.box(face+side*4,h/2,z,8,h,depth-.025,0x372951);
        b.box(face,h,z,.72,.17,depth,neon);
        b.box(face,h-.3,z,.51,.064,depth,neon);
        b.box(face-side*.5,h*.6,z,1.19,.19,depth-.11,0x331941);
        b.box(face-side*1.11,h*.6,z,.08,.095,depth-.12,neon);
        b.box(face-side*.1,h/2,front,.33,h,.31,0x955478);
        // Reflected window light falls away from each bay towards the curb.
        const pavement=(d,z)=>[face-side*d,.158,z];
        const spill=new THREE.Color(neon).multiplyScalar(.18);
        b.fade(pavement(.02,front),pavement(.02,back),pavement(3.3,back),pavement(3.3,front),spill,0x2c263f);
        storefront(faces,side,face,front,back,h,tile,1,i===0&&!!street);
        if (i%2===0 && !lowRise) {
            tower(b,side*(27+random()*10),z,8+random()*20,random);
        }
        for(let j=0;j<5;j++) {
            const k=front-(j+.5)*depth/5;
            b.box(side*8.689,.27,k,.21,.079,.75, j%2?0xffab5c:0xfff5c8);
            b.box(side*10.85,.16,k,4.5,.012,.024,0x16122c);
        }
        if (i%3===0) {
            const shop=shops[Math.floor(i/3)%shops.length];
            if (!signs.has(shop)) {
                signs.set(shop,paintTexture(512,384,c=>{
                    c.translate(256,209);
                    c.scale(2.74,2.74);
                    marquee(c,shop,0,0);
                }));
            }
            const post=side*11.75;
            b.box(post,2.72,z,.17,5.44,.17,0x343552);
            scene.add(sign(signs.get(shop),post,5.61,z+.13,6.56,4.92,true));
        }
        palm(b,side*(10.22+random()*.88),front-depth*.89,7.4+random()*4.9,random);
    }
    scene.add(b.mesh(),faces.mesh(fronts));
}

// Low stucco shopping plazas along W 49th, set back behind the sidewalk.
function directory(shops) {
    return paintTexture(384,512,(c,w,h)=>{
        c.fillStyle='#e4cba7';
        c.fillRect(0,0,w,h);
        c.textAlign='center';
        c.fillStyle='#0a5056';
        c.fillRect(10,10,w-20,128);
        c.fillStyle='#fff2b1';
        c.font='italic bold 67px Arial';
        c.fillText('PLAZA 49',w/2,97,w-48);
        shops.slice(0,4).forEach((shop,i)=>{
            const y=150+i*90;
            c.fillStyle=i%2?'#fff0c9':shop.trim;
            c.fillRect(10,y,w-20,78);
            c.fillStyle=i%2?'#442940':'#fff9eb';
            c.font='bold 49px Arial';
            c.fillText(shop.name.toUpperCase(),w/2,y+56,w-52);
        });
    });
}

function awning(b,side,face,front,back) {
    const p=(z,depth,y)=>[face-side*depth,y,z];
    for(let i=0;i<12;i++) {
        const a=front+(back-front)*i/12, k=a+(back-front)/12;
        const color=i%4===0 ? 0xffead9 : (i%4===2 ? 0x2e806a : 0x206456);
        b.quad(p(a,0,4.21),p(k,0,4.21),p(k,1.55,3.13),p(a,1.55,3.13),color);
        b.quad(p(a,1.55,3.13),p(k,1.55,3.13),p(k,1.55,2.92),p(a,1.55,2.92),color,.62);
    }
    for(const z of [front,back]) b.triangle(p(z,0,4.21),p(z,1.55,3.13),p(z,0,3.13),0x103b3a);
}

function plaza(scene,walls,side,near,far,index,street,random) {
    const b=new Batch(), faces=new Batch();
    const length=near-far,mid=(near+far)/2;
    const face=side*17.2;
    const n=Math.max(2,Math.round((length-5)/10));
    const size=(length-5)/n;
    const district=side<0?'left':'right';
    const shops=shopsForBlock(district,index,street);
    for(let i=1;shops.length<Math.max(4,n);i++) shops.push(...shopsForBlock(district,index+i));
    const pylonBay=2*Math.floor(n/4)+1;
    // A cream parapet, recessed windows and taller corner bays.
    b.box(side*19,.07,mid,21,.14,length,0x39334c);
    b.box(side*8.59,.14,mid,.22,.2,length,0xc39b92);
    b.box(side*10.14,.16,mid,2.9,.042,length,0x776079);
    b.box(face+side*5,2.96,mid,10,5.92,length-5,0xb98b80);
    b.box(face,5.93,mid,.45,.22,length-4.9,0xffddad);
    b.box(face,5.66,mid,.29,.09,length-5,0x99665e);
    for(let i=0;i<n;i++) {
        const front=near-2.5-i*size, back=front-size, z=(front+back)/2;
        const corner=i===0||i===n-1, shop=shops[i];
        const h=corner ? 6.68 : 5.91;
        if(corner) {
            b.box(face+side*4,h/2,z,8.24,h,size,0xd0a490);
            b.box(face+side*4,h,z,8.65,.19,size+.24,0xffdab3);
            b.box(face+side*4,h-.23,z,8.52,.1,size+.17,0x955a5d);
        }
        const x=face-side*(corner ? .18 : .01);
        storefront(faces,side,x,front,back,4.15,(i+index)%5,.57,i===0);
        awning(b,side,x,front-.21,back+.21);
        for(const k of [front-.12,back+.12]) {
            b.box(x-side*.21,h*.5,k,.55,h,.25,0xe4c2a8);
            b.box(x-side*.22,.53,k,.71,.84,.29,0x725563);
        }
        b.box(x-side*.93,3.04,z,.24,.09,size-.64,0xffd491);
        const name=paintTexture(512,88,(c,w)=>{
            c.font='bold 65px Arial';
            c.textAlign='center';
            c.fillStyle='#572335';
            c.fillText(shop.name.toUpperCase(),w/2,72,w-20);
            c.fillStyle=i%2?'#fff1cc':'#ff6244';
            c.fillText(shop.name.toUpperCase(),w/2,66,w-20);
        });
        const fascia=sign(name,x-side*.26,4.94,z,size*.8,1.25,true);
        fascia.rotation.y=-side*Math.PI/2;
        scene.add(fascia);
        const paving=(d,k)=>[x-side*d,.151,k];
        b.fade(paving(.1,front),paving(.1,back),paving(5,back),paving(5,front),0xb56b55,0x39334c);
        for(let j=0;j<3;j++) b.box(side*13.9,.157,front-j*size/3,4,.012,.075,0xe2bc9e);
        if(i%2===0) {
            if(i!==pylonBay-1) palm(b,side*10.7,z,8.1+random()*3.15,random);
            if(corner) palm(b,side*11.44,z-2.33,6.8,random);
            b.box(side*10.64,.35,z+2.54,1.25,.43,3.1,0x213c33);
            for(let j=0;j<9;j++) {
                const k=z+1.18+j*.34;
                b.box(side*10.64,.56,k,1.21+random()*.23,.24+random()*.18,.4,
                    [0x316139,0x395937,0x305837][j%3]);
            }
        }
    }
    const post=side*11.03, z=near-size*(pylonBay+.15)-2.5;
    b.box(post,1.7,z,.69,3.4,.46,0xd0aa9a);
    b.box(post,6.21,z,4.44,5.76,.44,0x51425c);
    b.box(post,9.12,z,4.67,.16,.58,0xffda94);
    scene.add(sign(directory(shops),post,6.21,z+.25,4.29,5.61));
    scene.add(b.mesh(),faces.mesh(walls));
}

// W 16th to W 18th. Turn the recessed entrance toward approaching cars.
function westland(scene,near,far,random) {
    const b=new Batch(), length=near-far, middle=(near+far)/2;
    const z=near-length*.63, yaw=.48, width=24, height=10.6;
    const x=-24, dx=width/2*Math.cos(yaw), dz=width/2*Math.sin(yaw);
    b.box(-23,.07,middle,29,.14,length,0x31283c);
    b.box(-8.61,.16,middle,.22,.21,length,0xc39b92);
    b.box(-9.85,.15,middle,2.3,.05,length,0x856a72);
    for(let k=near-3;k>z+dz;k-=3.6) b.box(-25,.16,k,6,.016,.105,0xffdeb5);
    // The ochre wings meet the two ends of the angled facade.
    for(const [face,front,back] of [[x-dx,near-1,z+dz],[x+dx,z-dz,far+1]]) {
        const mid=(front+back)/2, span=front-back;
        b.box(face-4,4.7,mid,8,9.4,span,0xe7a841);
        b.box(face-4,9.45,mid,8.4,.23,span,0xffdf8b);
        b.box(face,2.74,mid,.12,5.2,span,0x593643);
        for(let k=front-2.4;k>back+2;k-=4.8) {
            b.box(face+.15,2.6,k,.16,4.62,4.42,0x163149);
            b.box(face+.25,4.82,k,.82,.18,4.7,0xffcb7a);
            b.box(face+.26,2.6,k,.2,4.56,.11,0xeac9a5);
            b.box(face+.18,5.76,k,.4,1.26,.33,0xb65a39);
        }
    }
    const entrance=new THREE.Group(), shell=new Batch();
    entrance.position.set(x,.15,z);
    entrance.rotation.y=yaw;
    shell.box(0,height/2,-3.1,width,height,6,0xda9333);
    shell.box(0,height,-3,width+.32,.24,6.48,0xffdf92);
    shell.box(0,.1,1.44,width,.2,3,0xcba889);
    shell.fade([-11,.06,3],[11,.06,3],[11,.06,10],[-11,.06,10],0xbf8351,0x332b40);
    const front=new THREE.TextureLoader().load(new URL('../street/westland.webp',import.meta.url).href);
    front.colorSpace=THREE.SRGBColorSpace;
    front.anisotropy=8;
    entrance.add(sign(front,0,height/2,0,width,height));
    for(const d of sides) {
        shell.box(10.7*d,.55,1.2,1.36,1.06,1.1,0xffbf50);
        shell.box(10.7*d,1.47,1.2,1.76,.93,1.48,0x28613d);
    }
    entrance.add(shell.mesh());
    scene.add(entrance);
    // A tall curbside sign is legible before the entrance comes into view.
    const post=near-19;
    b.box(-12.45,2.66,post,2.1,5.32,1,0xeaca94);
    b.box(-12.45,6.82,post,6.85,3.96,.72,0xce7631);
    b.box(-12.45,8.86,post,7.06,.19,.88,0xffeda5);
    const panel=paintTexture(768,432,(c,w,h)=>{
        c.fillStyle='#ffcf53';
        c.fillRect(0,0,w,h);
        c.textAlign='center';
        c.font='bold 126px Georgia, serif';
        for(const [label,y] of [['WESTLAND',173],['MALL',341]]) {
            c.fillStyle='#60351d';
            c.fillText(label,w/2,y+9,w-36);
            c.fillStyle='#006877';
            c.fillText(label,w/2,y,w-36);
        }
        c.fillStyle='#007e88';
        c.fillRect(0,397,w,35);
    });
    scene.add(sign(panel,-12.45,6.82,post+.38,6.63,3.78));
    for(const [px,k] of [[-16.3,near-3],[-13.3,near-27],[-11.58,far+9]]) {
        palm(b,px,k,10+random()*2,random);
    }
    scene.add(b.mesh());
}

export function banner(text,finish=false) {
    return paintTexture(1024,176,(c,w,h)=>{
        c.fillStyle=finish?'#0b0b25':'#0a544d';
        c.fillRect(0,0,w,h);
        c.fillStyle='#fffde4';
        c.strokeStyle=finish?'#ff255f':'#ddf7ed';
        c.lineWidth=9;
        c.strokeRect(6,6,w-12,h-12);
        if (finish) {
            for (let i=0;i<24;i++) if (i<7||i>16) {
                for (let j=0;j<3;j++) if((i+j)%2) c.fillRect(32+i*40,28+j*40,40,40);
            }
        }
        c.font='italic 900 112px Arial';
        c.textAlign='center';
        c.fillText(text,w/2,127,finish?368:933);
    });
}

export function stripes(b,z,checker) {
    const flat=(a,t,w,h,color)=>b.quad([a,.018,t],[a+w,.018,t],[a+w,.018,t-h],[a,.018,t-h],color);
    if (checker) {
        for(let i=-12;i<12;i++) for(let j=0;j<2;j++)
            flat(i*.705,z-j*.66,.706,.66,(i+j)%2?0xffeee4:0x090b18);
    } else {
        flat(-8.5,z+.26,17,.1,0xffeee4);
        for(let i=-10;i<10;i++) flat(i*.85,z,.47,.79,0xd8d6da);
    }
}

function lights(scene,b,markings,z,label,flares) {
    stripes(markings,z+.91,false);
    stripes(markings,z-7.7,false);
    for (const side of sides) {
        const pole=side*9.59;
        b.box(pole,3.64,z,.24,7.28,.23,0x776979);
        b.box(pole,.67,z,.42,1.34,.39,0x584f66);
        b.box(pole,3.89,z+.122,.041,6.66,.016,0xe3a388);
        b.box(side*4.8,6.54,z,9.69,.18,.22,0x93818a);
        b.box(side*4.8,6.63,z,9.69,.031,.23,0xffcb9c);
        for (const lane of [3.43,6.76]) {
            const x=lane*side;
            b.box(x,6.54,z+.21,1.84,.72,.34,0x151226);
            b.panel(x,6.54,z+.39,1.76,.63,0x373143);
            for(let i=-1;i<=1;i++) {
                const cx=x+i*.545;
                b.box(cx,6.775,z+.51,.47,.059,.31,0x120e20);
                const rim=a=>[cx+.196*Math.cos(a),6.54+.196*Math.sin(a),z+.4];
                for(let j=0;j<12;j++) b.triangle([cx,6.54,z+.4],rim(j*TAU/12),
                    rim((j+1)*TAU/12),i===-1?0xff3b22:i===0?0x44322b:0x143339);
            }
            flares.push([x-.545,6.54,z+.54,0xff2716,2.15]);
        }
    }
    scene.add(sign(banner(label),0,6.53,z+.19,4.33,1.13));
}

function expressway(scene,b,start,end,flares) {
    const size=start-end, z=(start+end)/2;
    for (const s of sides) {
        b.box(s*11,3.75,z,2.5,7.5,size,0x393250);
        for(let i=0;i<4;i++) {
            const p=start-1.6-i*3.86;
            b.box(s*10,3.52,p,1.66,7.04,1.14,0x766580);
            b.box(s*4.4,6.54,p,3.1,.085,.32,0xffe9b8);
            b.box(s*9.146,2.92,p,.08,4.5,.181,0xff5369);
            flares.push([s*4.4,6.46,p,0xff953b,3.4]);
        }
    }
    b.box(0,7.49,z,76,1.25,size,0x4a425b);
    b.box(0,7.73,start+.1,76,.49,.21,0x97879a);
    b.box(0,7.07,start+.16,76,.089,.24,0xff9a4e);
    for(let i=0;i<7;i++) b.box(0,6.8,start-i*2.5,21,.345,.36,0x2d233c);
    scene.add(sign(banner('SR 826    /    PALMETTO EXPY'),0,7.63,start+.37,10.55,1.65));
}

export function boulevard(game,scene,flareTexture) {
    const rand=noise(305), signs=new Map(), flares=[];
    const shops=new THREE.TextureLoader().load(new URL('../street/shops.webp',import.meta.url).href);
    shops.colorSpace=THREE.SRGBColorSpace;
    shops.anisotropy=8;
    const walls=new THREE.MeshBasicMaterial({map:shops,side:THREE.DoubleSide});
    const marks=new Batch(), b=new Batch();
    const finish=roadZ(game,game.finishLineY);
    let near=14, index=0, street, mallNear;
    const bridge={y:game.overpassY,h:game.overpassHeight};
    const gaps=[...game.sideStreets,bridge].sort((a,b)=>b.y-a.y);
    for(const gap of [...gaps,null]) {
        const far=gap?roadZ(game,gap.y+gap.h):finish-142;
        if(near-far>4) {
            const plazaSide=index%2===0 ? -1 : 1;
            for (const side of sides) {
                if(side<0 && street==='W 16TH AVE') {
                    mallNear=near;
                    westland(scene,near,far,rand);
                } else if(side===plazaSide && near-far>35) plaza(scene,walls,side,near,far,index,street,rand);
                else block(scene,walls,side,near,far,index,street,signs,rand,index%3!==2);
            }
        }
        if(!gap) break;
        near=roadZ(game,gap.y);
        if(gap===bridge) expressway(scene,b,far,near,flares);
        else {
            lights(scene,b,marks,far,gap.name,flares);
            street=gap.name;
            index++;
        }
    }
    for(let z=8;z>finish-132;z-=16) {
        if(gaps.some(g=>z<roadZ(game,g.y+g.h)+.6&&z>roadZ(game,g.y)-.6)) continue;
        for(const s of sides) {
            // Keep the mall sign and entrance visible across the parking lot.
            if(s<0 && z<mallNear && z>mallNear-53) continue;
            lamp(b,s,z);
            flares.push([s*6.98,6.59,z+.32,0xff913b,5.1]);
        }
    }
    for (const side of sides) b.box(side*9.28,3.87,finish,.32,7.74,.36,0xaebdd7);
    scene.add(sign(banner('FINISH',true),0,6.64,finish+.22,18.96,2.42));
    stripes(marks,0,true);
    stripes(marks,finish,true);
    const paint=marks.mesh();
    paint.layers.set(1);
    scene.add(b.mesh(),paint);
    const halos=new Batch();
    for(const [x,y,z,color,w] of flares) {
        halos.panel(x,y,z,w,w*.78,color);
        halos.uv.push(0,0,1,0,1,1,0,0,1,1,0,1);
    }
    scene.add(halos.mesh(new THREE.MeshBasicMaterial({
        map:flareTexture,vertexColors:true,transparent:true,depthWrite:false,
        blending:THREE.AdditiveBlending, fog:false
    })));
}
