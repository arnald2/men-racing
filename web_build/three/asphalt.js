import * as THREE from '../vendor/three/three.module.min.js';
import { noise } from './geometry.js';
import { LAMP_SPACING } from '../okeechobee.js';

function gravel() {
    const data = new Uint8Array(512*512*4);
    const rand = noise(49);
    for (let i=0;i<data.length;i++) data[i]=rand()*256;
    const grit = new THREE.DataTexture(data,512,512);
    grit.magFilter = THREE.LinearFilter;
    grit.minFilter = THREE.LinearMipMapLinearFilter;
    grit.generateMipmaps = true;
    grit.wrapS = grit.wrapT = THREE.RepeatWrapping;
    grit.needsUpdate = true;
    return grit;
}

// A low-resolution reflected view keeps shop fronts, traffic and tail lights
// aligned with the wet asphalt. Ripple the lookup, leaving the lane paint sharp.
export class Asphalt {
    constructor({divided=false} = {}) {
        this.mirror = new THREE.PerspectiveCamera();
        this.mirror.layers.enable(2);
        this.target = new THREE.WebGLRenderTarget(512,288);
        this.grit = gravel();
        this.uniforms = {
            mirror:{value:this.target.texture}, grit:{value:this.grit},
            size:{value:new THREE.Vector2()}, player:{value:new THREE.Vector4()},
            rival:{value:new THREE.Vector4()}, tint:{value:new THREE.Color()},
            boost:{value:0}, bridge:{value:new THREE.Vector2()}
        };
        const surface = new THREE.ShaderMaterial({
            uniforms:this.uniforms,
            transparent:divided,
            defines:divided ? { DIVIDED: 1, LAMP_SPACING: LAMP_SPACING.toFixed(1) } : {},
            vertexShader:`
                varying vec3 p;
                void main(){
                    p = (modelMatrix * vec4(position,1.)).xyz;
                    gl_Position = projectionMatrix * viewMatrix * vec4(p,1.);
                }`,
            fragmentShader:`
                varying vec3 p;
                uniform sampler2D mirror, grit;
                uniform vec2 size, bridge;
                uniform vec4 player, rival;
                uniform vec3 tint;
                uniform float boost;

                float line(float d, float radius) {
                    float aa = min(.25, fwidth(d)*.65+.002);
                    return 1.-smoothstep(radius-aa,radius+aa,abs(d));
                }
                vec3 lights(vec4 car) {
                    vec2 v = p.xz - car.xy;
                    float d = -v.y-2.;
                    float x = abs(v.x-d*car.z);
                    float beam = smoothstep(-.35,.45,d)*(1.-smoothstep(.1,13.,d));
                    float lamp = (x-.78-d*.08)/(.48+.21*max(d,0.));
                    float cone = beam*(.18*exp(-lamp*lamp*.14)+.53*exp(-lamp*lamp));
                    float a = v.y-2.;
                    float tail = smoothstep(-.85,.08,a)*(1.-smoothstep(.1,4.,a));
                    float lobe = (abs(v.x+car.z*1.8)-.73)/.36;
                    return vec3(.34,.7,1.)*cone + vec3(1.,.009,.025)*tail*exp(-lobe*lobe)*car.w;
                }
                void main(){
                    vec2 uv=gl_FragCoord.xy/size;
                    uv.y=1.-uv.y;
                    vec2 st=p.xz;
                    float x=abs(p.x);
                    float depth=cameraPosition.z-p.z;
                    vec3 grain=texture2D(grit,st*.061).rgb-.5;
                    vec3 ripple=texture2D(grit,st*vec2(.009,.051)).rgb-.5;
                    vec3 pools=texture2D(grit,st*.0016).rgb-.5;
                    float wet=clamp(.59+pools.g*.74+grain.r*.7+ripple.b*.4,.1,1.);
                    uv+=vec2(.02,.081)*(ripple.xy+grain.xy*.38+pools.xy*.28)*min(1.,14./depth);
                    vec3 reflected=texture2D(mirror,uv).rgb*.54;
                    vec2 blur=vec2(.002,.019)*(1.-wet*.67);
                    reflected+=(texture2D(mirror,uv-blur).rgb+texture2D(mirror,uv+blur).rgb)*.23;
                    float shade=smoothstep(bridge.x-2.,bridge.x+1.,p.z)*(1.-smoothstep(bridge.y-1.,bridge.y+2.,p.z));
                    float path=abs(mod(x,4.25)-2.125);
                    float wear=smoothstep(.08,.45,abs(path-.76+pools.x*.08));
                    vec3 asphalt=vec3(.014,.021,.051)*(.66+wear*.34)*(1.-shade*.8);
                    vec3 c=asphalt+reflected*wet*(.52+.29*smoothstep(5.,28.,depth));
                    #ifdef DIVIDED
                        float lamp=mod(p.z-8.+.5*LAMP_SPACING,LAMP_SPACING)-.5*LAMP_SPACING;
                        c+=vec3(.34,.151,.05)*exp(-.14*pow(abs(p.x-6.3),2.)-.043*lamp*lamp);
                        c+=vec3(.12,.064,.021)*exp(-.17*pow(abs(p.x+7.),2.)-.022*lamp*lamp);
                    #else
                        float lamp=mod(p.z+16.,16.)-8.;
                        c+=vec3(.27,.105,.024)*exp(-.16*pow(abs(x-6.7),2.)-.09*lamp*lamp);
                    #endif
                    c+=lights(player)+lights(rival);
                    vec2 v=p.xz-player.xy;
                    c+=mix(tint,vec3(.03,.47,1.),boost)*(.35+boost*.43)*exp(-v.x*v.x*.74-v.y*v.y*.21);
                    c*=.96+grain.g*.68+ripple.x*.21;
                    float dash=1.-smoothstep(1.66,1.76,abs(mod(p.z,8.)-4.));
                    float divider=line(x-4.25,.082)*dash;
                    float edge=line(x-8.385,.075);
                    #ifdef DIVIDED
                        // All four lanes run in the same direction along the canal.
                        divider+=line(x,.082)*dash;
                        float yellow=edge*step(p.x,0.);
                        edge-=yellow;
                        vec3 haze=vec3(.018,.027,.055);
                        float alpha=1.-smoothstep(78.,160.,depth);
                    #else
                        float yellow=line(x-.13,.058);
                        vec3 haze=vec3(.19,.078,.225);
                        float alpha=1.;
                    #endif
                    c+=((divider+edge)*vec3(.62,.69,.83)+yellow*vec3(1.,.57,.076))
                        *(.59+grain.b*.48)*(1.-shade*.68);
                    c=mix(c,haze,smoothstep(36.,144.,depth));
                    gl_FragColor=vec4(c,alpha);
                    #include <colorspace_fragment>
                }`
        });
        this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(66,166),surface);
        if(divided) this.mesh.renderOrder=-1;
        this.mesh.rotation.x = -Math.PI/2;
    }

    render(renderer,scene,camera) {
        const { mirror,mesh,target,uniforms } = this;
        renderer.getDrawingBufferSize(uniforms.size.value);
        mesh.position.z=camera.position.z-80;
        mirror.projectionMatrix.copy(camera.projectionMatrix);
        // Reflect the principal point too when looking down an off-axis course.
        mirror.projectionMatrix.elements[9] *= -1;
        mirror.position.copy(camera.position);
        mirror.position.y*=-1;
        mirror.rotation.set(-camera.rotation.x,camera.rotation.y,-camera.rotation.z,'YXZ');
        // Layer 0 is shared. Layer 1 holds the road, shadows and full coupe
        // models. Layer 2 supplies the much cheaper reflected bodywork.
        const sky=scene.background;
        scene.background=null;
        renderer.setRenderTarget(target);
        renderer.render(scene,mirror);
        renderer.setRenderTarget(null);
        scene.background=sky;
        renderer.render(scene,camera);
    }

    dispose() {
        this.target.dispose();
        this.grit.dispose();
    }
}
