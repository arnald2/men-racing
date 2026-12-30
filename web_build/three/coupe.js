import * as THREE from '../vendor/three/three.module.min.js';
import { GLTFLoader } from '../vendor/three/addons/loaders/GLTFLoader.js';

// The Meshy coupe has one outlet per side. Positions are in chassis space.
export const coupePipes = { offsets:[.608], y:.231, z:2.083, bore:.057 };
let loading, source;
let boosterLoading, boosterSource;

// Both 3D views share the download. The original procedural tuner is still
// available if the model or its embedded texture cannot be decoded.
export function loadCoupe() {
    loading ??= new GLTFLoader().loadAsync(new URL('../models/chad.glb',import.meta.url).href)
        .then(({scene})=>{
            const mesh=scene.children[0];
            // The export points along -X with its origin in the body. Fit the
            // existing bumper length, track and roof height, facing -Z.
            mesh.geometry.rotateY(-Math.PI/2).translate(0,.216,0).scale(2.81,2.98,2.21);
            mesh.material.map.anisotropy=4;
            source=mesh;
        })
        .catch(error=>console.warn('Using the built-in coupe',error));
    return loading;
}

export function loadBooster() {
    boosterLoading ??= new GLTFLoader().loadAsync(new URL('../models/booster.glb',import.meta.url).href)
        .then(({scene})=>{
            const mesh=scene.children[0];
            // Rear dorsal fin & nozzle lip sit on +Z; rack bottom sits at minY = -0.5228.
            // Shift bottom flush to y = 0 and scale cleanly to fit the coupe roof.
            mesh.geometry.translate(0,.5228,0).scale(1.12,1.12,1.28);
            mesh.material.map.anisotropy=4;
            boosterSource=mesh;
        })
        .catch(error=>console.warn('Using the built-in roof rocket',error));
    return boosterLoading;
}

// Heat belongs to the sheet metal. Keep the glass, tyres and shaded trim
// dark, with hotter creases and pale stripes that still describe the car.
export const heatedPaint = `
    uniform float engineHeat;
    vec3 heatBody(vec3 lit, vec3 base, vec3 normal, float height, float glass, float fres) {
        if(engineHeat <= 0.) return lit;
        float hot = smoothstep(0.,.59,engineHeat);
        float critical = smoothstep(.37,1.,engineHeat);
        float metal = smoothstep(.12,.51,height)*(1.-.84*glass);
        float stripe = smoothstep(.16,.67,min(base.r,min(base.g,base.b)));
        float light = clamp(dot(lit,vec3(.3,.59,.11)),0.,1.);
        float fold = min(1.,length(fwidth(normal))*1.6+fres);
        float edge = fold*(.28+.72*critical)+stripe;
        vec3 cherry = vec3(.25+1.14*light+.18*normal.y,.002,.003);
        vec3 ember = vec3(.46,.013,.001)*critical + vec3(.9,.052+.43*critical,.015)*edge;
        vec3 hotPaint = cherry+ember+vec3(.45,.17,.04)*light*light;
        return mix(lit,hotPaint,hot*metal);
    }
`;

export function coupeBody(bridge,variant=0) {
    if(!source) return null;
    // High-contrast automotive clear-coat shader with height AO, glossy tinted
    // glass, directional light modeling, era neon reflections, and live thrust glow.
    const map=source.material.map.clone();
    const material=new THREE.ShaderMaterial({
        uniforms:{
            bridge,
            paint:{value:map},
            brake:{value:0},
            engineHeat:{value:0},
            paintVariant:{value:variant},
            envLeft:{value:new THREE.Color(0x16b8ff)},
            envRight:{value:new THREE.Color(0xff1e6b)},
            keyColor:{value:new THREE.Color(0xffd2a0)},
            thrustGlow:{value:0}
        },
        side:THREE.DoubleSide,
        vertexShader:`
            varying vec2 st;
            varying vec3 world, body, worldNorm;
            void main(){
                st=uv;
                body=position;
                world=(modelMatrix*vec4(position,1.)).xyz;
                worldNorm=mat3(modelMatrix)*normal;
                gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
            }`,
        fragmentShader:`
            uniform sampler2D paint;
            uniform vec2 bridge;
            uniform float brake;
            uniform float paintVariant;
            ${heatedPaint}
            uniform vec3 envLeft;
            uniform vec3 envRight;
            uniform vec3 keyColor;
            uniform float thrustGlow;
            varying vec2 st;
            varying vec3 world, body, worldNorm;
            void main(){
                vec3 origAlbedo=texture2D(paint,st).rgb;
                vec3 albedo=origAlbedo;
                if(paintVariant>0.5) {
                    float blueMask=smoothstep(0.012,0.12,origAlbedo.b-origAlbedo.r)
                                  *smoothstep(-0.02,0.08,origAlbedo.b-origAlbedo.g*0.78);
                    if(paintVariant<1.5) {
                        vec3 redPaint=vec3(
                            origAlbedo.b*1.12+origAlbedo.r*0.15,
                            origAlbedo.g*0.08+origAlbedo.r*0.02,
                            origAlbedo.r*0.18+origAlbedo.b*0.04
                        );
                        albedo=mix(albedo,redPaint,blueMask);
                    } else {
                        vec3 greenPaint=vec3(
                            origAlbedo.r*0.30+origAlbedo.b*0.04,
                            origAlbedo.b*0.88+origAlbedo.g*0.20,
                            origAlbedo.g*0.18+origAlbedo.b*0.06
                        );
                        albedo=mix(albedo,greenPaint,blueMask);
                    }
                }
                vec3 n=normalize(worldNorm);
                // Smooth curved panel perturbation for clean automotive highlight roll-off
                n=normalize(n+vec3(body.x*0.14,0.,body.z*0.04));
                vec3 view=normalize(cameraPosition-world);
                // Ensure consistent shading on double-sided interior/trim facets
                if(dot(n,view)<0.) n=-n;
                vec3 r=reflect(-view,n);

                // Ground tires, wheel arches and lower diffuser in rich dark shadow
                float ao=mix(0.36,1.,smoothstep(0.08,0.56,body.y));
                vec3 keyDir=normalize(vec3(-0.42,0.80,-0.44));
                vec3 rimDir=normalize(vec3(0.55,0.45,0.70));
                float ndl=max(0.,dot(n,keyDir));
                float skyGrad=smoothstep(-0.35,0.85,n.y);
                float lamp=pow(max(0.,cos(0.393*world.z+3.6*r.z+r.x)),12.);
                float fres=pow(1.-max(dot(n,view),0.),3.4);

                // Separate glossy tinted glass from painted body panels
                float luma=dot(origAlbedo,vec3(0.299,0.587,0.114));
                float isGlass=(1.-smoothstep(0.045,0.16,luma))*smoothstep(0.72,0.90,body.y);
                float coat=smoothstep(0.16,0.40,body.y);

                vec3 envTint=mix(envLeft,envRight,smoothstep(-0.65,0.65,r.x));
                float strip=exp(-abs(r.y-0.10)*20.)+0.62*exp(-abs(r.y-0.50)*28.);
                float specKey=pow(max(0.,dot(r,keyDir)),44.);
                float specRim=pow(max(0.,dot(r,rimDir)),20.);

                vec3 diff=albedo*ao*(0.24+0.58*ndl*keyColor+0.28*skyGrad+0.42*lamp);
                vec3 clearCoat=envTint*(strip*0.52+fres*0.44)
                              +keyColor*specKey*0.95
                              +vec3(0.88,0.94,1.)*specRim*0.35
                              +vec3(1.,0.72,0.44)*lamp*(0.06+strip*0.32);

                vec3 c=mix(diff+clearCoat*coat*0.72,
                           albedo*0.26+envTint*(strip*0.55+fres*0.85)+vec3(0.95,0.98,1.)*specKey*1.10,
                           isGlass);

                // Dynamic cyan-violet bounce light from roof rocket / NOS exhaust
                float rearWash=smoothstep(0.35,1.35,body.y)*smoothstep(-0.4,2.0,body.z);
                c+=vec3(0.24,0.82,1.)*thrustGlow*rearWash*0.72;

                float shade=smoothstep(bridge.x-2.,bridge.x+1.,world.z)*(1.-smoothstep(bridge.y-1.,bridge.y+2.,world.z));
                c*=1.-0.56*shade;
                float windows=isGlass*(1.-smoothstep(1.14,1.68,body.z));
                c=heatBody(c,origAlbedo,n,body.y,windows,fres);

                // Taillight glow ALWAYS reads origAlbedo so Ricky's red trunk never glows
                if(body.z>1.78 && body.y>.56 && body.y<.8) {
                    float red=smoothstep(.15,.5,origAlbedo.r-origAlbedo.g*1.6);
                    c+=red*vec3(1.,.026,.043)*(1.5+brake*3.2);
                }
                gl_FragColor=vec4(c,1.);
                #include <colorspace_fragment>
            }`
    });
    material.addEventListener('dispose',()=>map.dispose());
    const mesh=new THREE.Mesh(source.geometry.clone(),material);
    mesh.name=['Chad / Meshy coupe','Ricky / Meshy coupe','Kyle / Meshy coupe'][variant]||'Meshy coupe';
    return mesh;
}

export function boosterBody() {
    if(!boosterSource) return null;
    const map=boosterSource.material.map.clone();
    const material=new THREE.ShaderMaterial({
        uniforms:{
            paint:{value:map},
            envLeft:{value:new THREE.Color(0x16b8ff)},
            envRight:{value:new THREE.Color(0xff1e6b)},
            keyColor:{value:new THREE.Color(0xffd2a0)},
            thrustGlow:{value:0},
            clock:{value:0}
        },
        side:THREE.DoubleSide,
        vertexShader:`
            varying vec2 st;
            varying vec3 world, body, worldNorm;
            void main(){
                st=uv;
                body=position;
                world=(modelMatrix*vec4(position,1.)).xyz;
                worldNorm=mat3(modelMatrix)*normal;
                gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
            }`,
        fragmentShader:`
            uniform sampler2D paint;
            uniform vec3 envLeft;
            uniform vec3 envRight;
            uniform vec3 keyColor;
            uniform float thrustGlow;
            uniform float clock;
            varying vec2 st;
            varying vec3 world, body, worldNorm;
            void main(){
                vec3 albedo=texture2D(paint,st).rgb;
                vec3 n=normalize(worldNorm);
                vec3 view=normalize(cameraPosition-world);
                if(dot(n,view)<0.) n=-n;
                vec3 r=reflect(-view,n);

                vec3 keyDir=normalize(vec3(-0.42,0.82,-0.38));
                vec3 rimDir=normalize(vec3(0.55,0.42,0.72));
                float key=max(0.,dot(n,keyDir));
                float fres=pow(1.-max(dot(n,view),0.),2.8);
                float specKey=pow(max(0.,dot(r,keyDir)),52.);
                float specRim=pow(max(0.,dot(r,rimDir)),24.);

                float sat=max(albedo.r,max(albedo.g,albedo.b))-min(albedo.r,min(albedo.g,albedo.b));
                float metal=1.-smoothstep(0.16,0.42,sat);
                vec3 envTint=mix(envLeft,envRight,smoothstep(-0.6,0.6,r.x));
                float strip=exp(-abs(r.y-0.08)*18.)+0.55*exp(-abs(r.y-0.48)*24.);
                float hemi=smoothstep(-0.5,0.15,r.y);

                // High-contrast gleaming chrome vs crisp glossy painted fins/straps
                vec3 chrome=albedo*(0.20+0.38*key*keyColor)*mix(0.65,1.15,hemi)
                           +envTint*(strip*0.72+fres*0.55)
                           +vec3(1.,0.98,0.95)*specKey*1.35
                           +vec3(0.75,0.88,1.)*specRim*0.65;

                vec3 painted=albedo*(0.26+0.89*key*keyColor+0.25*hemi)
                            +envTint*fres*0.24
                            +keyColor*specKey*0.65;

                vec3 lit=mix(painted,chrome,metal);

                // Live pulsing alien cyan nozzle/glyphs and violet neon bands
                float pulse=1.+0.18*sin(clock*6.);
                float cyanGlow=smoothstep(0.16,0.46,min(albedo.g,albedo.b)-albedo.r);
                float violetGlow=smoothstep(0.16,0.46,min(albedo.r,albedo.b)-albedo.g);
                lit+=albedo*(cyanGlow*0.95+violetGlow*0.70)*pulse;

                // Intense cyan exhaust flare bathing the rear nozzle during thrust
                float rearFlare=smoothstep(0.15,1.25,body.z)*thrustGlow;
                lit+=vec3(0.30,0.90,1.)*rearFlare*0.85;

                gl_FragColor=vec4(lit,1.);
                #include <colorspace_fragment>
            }`
    });
    material.addEventListener('dispose',()=>map.dispose());
    const mesh=new THREE.Mesh(boosterSource.geometry.clone(),material);
    mesh.name='Alien NOS / Meshy booster';
    mesh.mountY=1.24;
    mesh.mountZ=.08;
    mesh.nozzleY=.41;
    mesh.nozzleZ=1.22;
    return mesh;
}
