import { WebGLRenderer } from '../vendor/three/three.module.min.js';

// Keep the HUD at native resolution. Only lower the WebGL buffer after
// sustained missed frames, ignoring loading stalls and background tabs.
export class RenderScale {
    scale = 1;
    last = 0;
    samples = 0;
    elapsed = 0;
    stable = 0;

    update(now) {
        const dt=now-this.last;
        this.last=now;
        if(dt<=0 || dt>120) return this.scale;
        this.elapsed+=dt;
        if(++this.samples<45) return this.scale;
        const avg=this.elapsed/this.samples;
        if(avg>22) this.scale=Math.max(.75,this.scale-.125);
        this.stable=avg<17.5 ? this.stable+1 : 0;
        if(this.stable===8) {
            this.scale=Math.min(1,this.scale+.125);
            this.stable=0;
        }
        this.samples=this.elapsed=0;
        return this.scale;
    }
}

// Let the browser composite WebGL beneath the transparent HUD. This avoids
// copying a full frame from the GPU into a 2D canvas on every steering tick.
export class RaceView {
    resolution=new RenderScale();

    constructor(game,onFailure,alpha) {
        this.game=game;
        const canvas=document.createElement('canvas');
        const context=canvas.getContext('webgl2',{alpha,antialias:true});
        if(!context) throw new Error('WebGL 2 is required');
        this.renderer=new WebGLRenderer({canvas,context,alpha});
        this.renderer.setSize(1280,720,false);
        canvas.style.cssText='width:100%;height:100%';
        canvas.addEventListener('webglcontextlost',()=>onFailure(new Error('WebGL context lost')),{once:true});

        const overlay=document.createElement('canvas');
        overlay.width=1280;
        overlay.height=720;
        overlay.style.cssText='position:absolute;inset:0';
        this.hud=overlay.getContext('2d');
        this.layers=document.createElement('div');
        this.layers.style.cssText='position:absolute;inset:0;pointer-events:none';
        this.layers.append(canvas,overlay);
        this.layers.hidden=true;
        game.canvas.after(this.layers);
    }

    beginFrame() {
        if(this.layers.hidden) this.layers.hidden=false;
        const scale=this.resolution.update(this.game.lastTime);
        if(this.renderer.domElement.width!==1280*scale)
            this.renderer.setSize(1280*scale,720*scale,false);
        this.hud.clearRect(0,0,1280,720);
        return this.hud;
    }

    hide() {
        if(!this.layers.hidden) this.layers.hidden=true;
    }

    dispose() {
        this.layers.remove();
        this.renderer.dispose();
    }
}
