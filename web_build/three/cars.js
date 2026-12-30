import * as THREE from '../vendor/three/three.module.min.js';
import { Batch, paintTexture, sign } from './geometry.js';
import { coupeBody, coupePipes, heatedPaint } from './coupe.js?v=47';

const black = 0x080818, rubber = 0x121120, silver = 0xb6c9ee;
const sides = [-1,1];
// Local coordinates of the four openings in the rear diffuser.
export const tailpipes = { offsets:[.65,.873], y:.329, z:2.126, bore:.08 };

export function shadowTexture() {
    return paintTexture(128,128,c=>{
        const falloff=c.createRadialGradient(64,64,0,64,64,64);
        falloff.addColorStop(0,'#02020cff');
        falloff.addColorStop(.63,'#02020be1');
        falloff.addColorStop(1,'#02020c00');
        c.fillStyle=falloff;
        c.fillRect(0,0,128,128);
    });
}

export function groundShadow(map,width=3.74,length=6.44) {
    const shadow=new THREE.Mesh(new THREE.PlaneGeometry(width,length),
        new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
    shadow.rotation.x=-Math.PI/2;
    shadow.position.y=.031;
    shadow.layers.set(1);
    shadow.renderOrder=-1;
    return shadow;
}

// The broad sky reflection, hot strip lights on the fenders and passing
// lamp highlights are evaluated in world space, even when the car turns.
function lacquer(bridge) {
    return new THREE.ShaderMaterial({
        uniforms:{bridge,engineHeat:{value:0}},
        side:THREE.DoubleSide, vertexColors:true,
        vertexShader:`
            varying vec3 paint, p, n, body;
            void main(){
                paint=color;
                body=position;
                p=(modelMatrix*vec4(position,1.)).xyz;
                n=mat3(modelMatrix)*normal;
                gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
            }`,
        fragmentShader:`
            uniform vec2 bridge;
            ${heatedPaint}
            varying vec3 paint, p, n, body;
            void main(){
                vec3 v=normalize(cameraPosition-p);
                vec3 N=normalize(n);
                N=normalize(N+sign(N.y)*vec3(.23*body.x,0.,.068*body.z));
                vec3 r=reflect(-v,N);
                float fres=pow(clamp(1.-abs(dot(N,v)),0.,1.),4.);
                float sky=smoothstep(-.4,.85,r.y);
                float lamp=pow(max(0.,cos(.393*p.z+4.*r.z+3.*r.x)),11.);
                vec3 neon=mix(vec3(.03,.55,1.),vec3(1.,.02,.24),smoothstep(-.35,.35,r.x));
                float strip=exp(-abs(r.y-.08)*28.)+.65*exp(-abs(r.y-.6)*42.);
                bool glass=max(max(paint.r,paint.g),paint.b)<.03;
                vec3 c=paint*(.14+.82*sky+.56*lamp)+vec3(.009,.019,.051)*sky;
                c+=neon*(strip*.56+fres*.34)+vec3(1.,.65,.34)*lamp*(.08+strip*.7);
                c+=vec3(.75,.87,1.)*pow(max(0.,dot(r,normalize(vec3(-.5,.85,-.3)))),32.);
                if(glass) c=c*.38+vec3(.01,.013,.05)*smoothstep(.9,1.44,body.y);
                float tunnel=smoothstep(bridge.x-2.,bridge.x+1.,p.z)*(1.-smoothstep(bridge.y-1.,bridge.y+2.,p.z));
                c*=1.-tunnel*.48;
                c=heatBody(c,paint,N,body.y,glass?1.:0.,fres);
                gl_FragColor=vec4(mix(c,vec3(.34,.084,.204),smoothstep(30.,128.,distance(cameraPosition,p))),1.);
                #include <colorspace_fragment>
            }`
    });
}

function ring(x,y,z,r,alongX=false,steps=24) {
    return Array.from({length:steps},(_,i)=>{
        const a=i*2*Math.PI/steps, u=r*Math.cos(a), v=r*Math.sin(a);
        return alongX ? [x,y+v,z+u] : [x+u,y+v,z];
    });
}

function disc(parts,x,y,z,outer,inner,color) {
    parts.join(ring(x,y,z,outer),ring(x,y,z,inner),color,true);
}

function wheels(parts,side,z,racing) {
    const x=(racing ? 1.1 : 1.04)*side;
    const face=r=>ring(x,.38,z,r,true);
    parts.join(face(.38),ring(x-.32*side,.38,z,.38,true),rubber,true);
    parts.join(face(.38),face(.29),black,true);
    parts.join(face(.29),face(.266),silver,true);
    parts.join(face(.266),face(.01),0x232839,true);
    const spokes=new Batch();
    for (let i=0; i<10; i++) {
        const a=i*Math.PI/5;
        const p=(r,t)=>[x+side*.004,r*Math.cos(t),r*Math.sin(t)];
        spokes.triangle(p(.03,a),p(.27,a-.06),p(.27,a+.108),0x92abc8);
    }
    const wheel=spokes.mesh();
    wheel.position.set(0,.38,z);
    return wheel;
}

function tailLights(parts,side,model) {
    const z=2.044;
    if (model===0) {
        for (const cx of [.515,.826]) {
            const x=cx*side, r=cx < .6 ? .126 : .146;
            disc(parts,x,.79,z,r+.017,0,black);
            disc(parts,x,.79,z+.002,r,0,0x910522);
            disc(parts,x,.79,z+.004,r,r*.67,0xff1549);
            disc(parts,x,.79,z+.006,r*.88,r*.77,0xffefe0);
            disc(parts,x,.79,z+.008,r*.49,0,0x480b27);
        }
    } else if (model===1) {
        for (const y of [.727,.79]) {
            const line=[[.32*side,y,z],[.85*side,y+.018,z],[.986*side,y+.11,z]];
            parts.join(line,line.map(([x,y,z])=>[x,y+.048,z]),0xff153b);
            parts.join(line.map(([x,y,z])=>[x,y+.017,z+.002]),line.map(([x,y,z])=>[x,y+.036,z+.002]),0xffecb5);
        }
    } else {
        for (let i=0;i<3;i++) {
            const x=.4+i*.197;
            const p=(u,v)=>[(x+u)*side,v,z];
            parts.quad(p(0,.68),p(.124,.68),p(.2,.915),p(.079,.915),0xff1241);
            parts.quad(p(.052,.68),p(.087,.68),p(.16,.915),p(.125,.915),0xffdb9f);
        }
    }
}

function tuner(parts,paint,color,index) {
    parts.box(0,.774,1.99,1.994,.352,.1,0x131125);
    parts.box(0,.324,2.005,1.96,.209,.092,black);
    parts.box(0,.52,2.014,2.02,.17,.053,color);
    paint.join([[-1,.603,2.04],[-.87,.602,2.08],[.87,.602,2.08],[1,.603,2.04]],
        [[-.96,.454,2.047],[-.74,.484,2.1],[.74,.484,2.1],[.96,.454,2.047]],color);
    parts.panel(0,.78,2.05,.65,.297,0x020310);
    // Carbon rear wing, adjustable uprights, diffuser and titanium pipes.
    const height=[1.28,1.13,1.39][index];
    parts.box(0,height,1.84,2.21,.065,.28,0x101121);
    parts.box(0,height+.037,1.954,2.215,.016,.06,0x62729b);
    for (const d of sides) {
        parts.box(1.09*d,height,1.83,.035,.156,.385,color);
        parts.box(.678*d,(height+1)/2,1.82,.065,height-1,.2,black);
        parts.box(.79*d,.538,2.09,.33,.029,.012,0xec2959);
        const edge=(x,y,z)=>[d*x,y,z];
        paint.join([edge(.91,1.005,1.93),edge(1.023,.933,2.03),edge(1.012,.622,2.061),edge(.965,.461,2.045)],
            [edge(.974,1.008,1.87),edge(1.079,.907,1.94),edge(1.068,.569,1.97),edge(.99,.362,1.928)],color);
        parts.quad(edge(.47,.246,2.071),edge(.546,.473,2.084),edge(.604,.467,2.083),edge(.538,.246,2.07),0x354062);
        parts.box(.764*d,.2,2.035,.498,.049,.115,0x242434);
        for (const i of [.085,.24,.395]) parts.box(i*d,.242,2.009,.035,.163,.30,0x38384d);
        const {offsets,y,z,bore}=tailpipes;
        for (const x of offsets) {
            parts.join(ring(d*x,y,1.97,.105),ring(d*x,y,z-.002,.105),0x5d657f,true);
            disc(parts,d*x,y,z-.001,.105,bore,silver);
            disc(parts,d*x,y,z,bore,0,black);
        }
        tailLights(parts,d,index);
        parts.box(d*.974,1.03,-.74,.357,.065,.098,black);
        parts.box(d*1.139,1.08,-.72,.25,.13,.177,color);
        parts.panel(d*1.139,1.08,-.627,.20,.08,0x233255);
        // Window rake and the sloping glass hatch.
        const hatch=[[.717*d,1.428,.53],[.841*d,1.022,1.559]];
        paint.join(hatch,hatch.map(([x,y,z])=>[x-.716*d,y,z]),0x09112a);
        parts.join(hatch, hatch.map(([x,y,z])=>[x+.075*d,y,z]),color);
        for (let i=1;i<8;i++) {
            const t=i/8;
            parts.panel(0,1.43-.406*t,.538+1.029*t,1.41+.22*t,.008,0x41516a);
        }
        parts.box(.201*d,1.455,.075,.159,.006,.799,black);
        parts.box(.201*d,1.022,1.744,.159,.012,.35,black);
        parts.box(.201*d,.544,2.1,.159,.125,.01,black);
    }
    parts.panel(0,1.087,1.418,.461,.029,0xff1645);
}

function plate(model) {
    return paintTexture(256,112,(c,w,h)=>{
        c.fillStyle='#fffae5';
        c.fillRect(0,0,w,h);
        c.textAlign='center';
        c.fillStyle='#0a6550';
        c.font='bold italic 23px Arial';
        c.fillText('FLORIDA',128,24);
        c.font='900 77px Arial';
        c.fillText(['MENG','BLING','TURBO'][model],128,94,233);
    });
}

function meshyCoupe(body,model,color) {
    const group=new THREE.Group();
    group.body=body;
    group.pipes=coupePipes;
    group.roof=1.29;
    group.tail=new THREE.Vector3(.71,.687,2.01);
    // The mirror only sees a blurred underside and illuminated bumper.
    // Keep the detailed Meshy body for the chase camera.
    body.layers.set(1);
    const reflection=new Batch();
    reflection.box(0,.49,0,1.86,.59,4.08,new THREE.Color(color).multiplyScalar(.34));
    reflection.box(0,.96,.01,1.55,.42,2.14,0x11132d);
    for(const side of sides) reflection.panel(.71*side,.69,2.05,.39,.095,0xff1230);
    const reflectedBody=reflection.mesh();
    reflectedBody.layers.set(2);
    group.add(reflectedBody);
    group.add(body,sign(plate(model),0,.399,2.067,.438,.158));
    const parts=new Batch();
    // The scan is one mesh. Fit moving five-spoke faces to the fixed tires.
    const rims=[];
    for(const side of sides) {
        const x=side*.94;
        for(const z of [-1.25,1.115]) {
            const face=r=>ring(x,.318,z,r,true);
            parts.join(face(.218),face(.197),silver,true);
            parts.join(face(.197),face(0),0x1c1a2a,true);
            const hub=new Batch();
            for(let j=0;j<5;j++) {
                const a=j*Math.PI*2/5;
                const p=(r,t)=>[x+side*.005,r*Math.cos(t),r*Math.sin(t)];
                hub.quad(p(.01,a-.8),p(.201,a-.13),p(.201,a+.13),p(.01,a+.8),0xb5bbcc);
            }
            const rim=hub.mesh();
            rim.position.set(0,.318,z);
            rims.push(rim);
        }
        const {offsets,y,z,bore}=coupePipes;
        const pipe=offsets[0]*side;
        disc(parts,pipe,y,z,.068,bore,silver);
        disc(parts,pipe,y,z+.0005,bore,0,black);
    }
    group.add(parts.mesh(),...rims);
    group.spin=phase=>{ for(const rim of rims) rim.rotation.x=-phase; };
    group.brake=on=>body.material.uniforms.brake.value=on?1:0;
    return group;
}

// Every chassis is centred on its collision rectangle, nose towards -Z.
export function vehicle(bridge,color,model=-1,body='sedan') {
    if(model>=0) {
        const coupe=coupeBody(bridge,model);
        if(coupe) return meshyCoupe(coupe,model,color);
    }
    const group=new THREE.Group(), paint=new Batch(), parts=new Batch();
    const racer=model>=0;
    const truck=body==='pickup', tall=body==='suv'||body==='minivan';
    const roof=tall?1.92:truck?1.67:1.45;
    const rear=tall ? 1.66 : truck ? .05 : .53;
    const width=racer?1.075:1.015;
    const stations=[
        [-2,.87,.64],[-1.69,.98,.828],[-1.23,width,.92],
        [-.48,width-.055,.953],[.6,width-.05,.977],[1.27,width,1.027],[1.86,width,1.018],[2,.99,.963]
    ];
    let prev;
    for (const [z,w,h] of stations) {
        const profile=[[w-.08,.195,z],[w-.034,.36,z],[w,.71*h,z],
            [w-.01,h-.124,z],[w-.053,h-.046,z],[w-.154,h,z]];
        const section=[...profile.map(([x,y,z])=>[-x,y,z]),...profile.reverse()];
        if (prev) paint.join(prev,section,color,true);
        prev=section;
    }
    paint.panel(0,.568,2,1.91,.76,color);
    parts.panel(0,.468,-2,1.67,.43,black);
    const frames=[[-1.26,.9,.888],[-.52,roof-.045,.739],[-.32,roof,.734],
        [rear-.06,roof,.734],[rear,roof-.024,.74],[tall ? 1.92 : truck ? .178 : 1.53,1.01,.868]];
    prev=null;
    for (const [z,h,w] of frames) {
        const row=[[-.912,.945,z],[-w-.044,h-.058,z],[-w,h,z],[w,h,z],[w+.044,h-.058,z],[.912,.945,z]];
        if (prev) paint.join(prev,row,z===-.52||z>rear-.03 ? 0x060d22 : color);
        prev=row;
    }
    const wheelsToSpin=[];
    for (const d of sides) {
        const p=(x,y,z)=>[d*x,y,z];
        paint.quad(p(.934,.973,-1.08),p(.802,roof-.07,-.46),
            p(.802,roof-.07,rear-.072),p(.934,1.012,tall ? 1.67 : truck ? .062 : 1.27),0x071021);
        parts.quad(p(.94,.987,.09),p(.81,roof-.07,.09),
            p(.81,roof-.07,.16),p(.94,.987,.16),black);
        parts.box(d*(width-.042),.824,.446,.04,.038,.259,black);
        parts.box(.965*d,.19,0,.164,.115,3.65,black);
        wheelsToSpin.push(wheels(parts,d,-1.29,racer),wheels(parts,d,1.305,racer));
        parts.panel(.674*d,.57,-2.01,.411,.094,0xfffdda);
        if (!racer) {
            parts.box(.771*d,.748,1.987,.387,.169,.057,0xa80622);
            parts.panel(.771*d,.755,2.021,.308,.074,0xff7664);
        }
    }
    if (racer) {
        group.pipes=tailpipes;
        group.roof=1.45;
        group.tail=new THREE.Vector3(.68,.797,2.05);
        tuner(parts,paint,color,model);
        group.add(sign(plate(model),0,.778,2.059,.522,.231));
    } else {
        parts.box(0,.38,2,1.955,.146,.06,black);
        parts.panel(0,.654,2.012,.51,.22,silver);
        if (truck) parts.box(0,1.03,1,1.71,.06,1.58,black);
        if (tall) parts.panel(0,1.38,1.951,1.49,.609,0x141b2c);
    }
    group.body=paint.mesh(lacquer(bridge));
    group.add(parts.mesh(),group.body,...wheelsToSpin);
    group.spin = phase => {
        for (const rim of wheelsToSpin) rim.rotation.x=-phase;
    };
    return group;
}
