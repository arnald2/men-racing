import * as THREE from '../vendor/three/three.module.min.js';
import { tailpipes } from './cars.js?v=47';

// Each box bounds the luminous gas behind a pipe. Sample along the
// camera ray so the jets foreshorten and reflect in the wet road.
export function exhaust(pipes=tailpipes) {
    const {offsets,y,z,bore}=pipes;
    const volume=new THREE.BoxGeometry(.54,.54,1.5).translate(0,0,.75);
    const clock={value:0};
    const material=new THREE.ShaderMaterial({
        transparent:true, depthWrite:false, premultipliedAlpha:true,
        uniforms:{clock,bore:{value:bore}},
        vertexShader:`
            uniform float clock;
            varying vec3 entry, ray;
            varying float phase, reach;
            void main(){
                vec4 eye=modelViewMatrix*instanceMatrix*vec4(position,1.);
                entry=position;
                ray=eye.xyz*mat3(modelViewMatrix);
                phase=clock*29.+float(gl_InstanceID)*4.7;
                reach=1.12+.17*sin(phase)+.09*sin(phase*1.71);
                gl_Position=projectionMatrix*eye;
            }`,
        fragmentShader:`
            uniform float bore;
            varying vec3 entry, ray;
            varying float phase, reach;
            void main(){
                // The camera is behind the car. Integrate from the near
                // side of the box to the plane of the exhaust opening.
                vec3 stepRay=ray*(entry.z/(-ray.z*20.));
                vec3 p=entry+.5*stepRay;
                vec3 light=vec3(0.);
                for(int i=0;i<20;i++,p+=stepRay){
                    float t=p.z/reach;
                    if(t>1.) continue;
                    float flow=18.*t-phase;
                    vec2 eddy=vec2(sin(flow),cos(1.37*flow));
                    vec2 center=t*t*(vec2(0.,.082)+.025*eddy);
                    float width=bore*(1.+.095*sin(23.*t)+.09*eddy.y-.49*t*t);
                    vec2 q=(p.xy-center)/width;
                    float r2=dot(q,q);
                    float core=exp(-2.5*r2);
                    vec3 flame=mix(vec3(1.4,2.,2.8),vec3(.005,.31,1.),smoothstep(.04,.35,t));
                    flame=mix(flame,vec3(1.35,.27,.055),smoothstep(.47,.82,t));
                    light+=(flame*core+vec3(.004,.017,.123)*exp(-.63*r2))
                        *(1.-smoothstep(.61,1.,t));
                }
                // Hot cores obscure the pavement, the thin outer gas adds light.
                light*=length(stepRay)*6.;
                float opacity=.81*smoothstep(.02,.67,max(light.b,light.r));
                gl_FragColor=vec4(light,opacity);
                #include <colorspace_fragment>
            }`
    });
    const jets=new THREE.InstancedMesh(volume,material,offsets.length*2);
    jets.position.set(0,y,z+.001);
    let index=0;
    for(const side of [-1,1]) for(const x of offsets)
        jets.setMatrixAt(index++,new THREE.Matrix4().makeTranslation(side*x,0,0));
    jets.visible=false;
    jets.update=(car,pitch,reduced)=>{
        jets.visible=car.isBoosting && !car.blocked && !car.hasExploded;
        // Keep the flow level as the nose lifts, retaining the car's yaw.
        jets.rotation.x=-pitch;
        clock.value=reduced ? 0 : car.visualTime;
    };
    return jets;
}
