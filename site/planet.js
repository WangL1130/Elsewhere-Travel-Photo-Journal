"use strict";

// A single, reusable WebGL layer for the atlas. Geometry and labels stay on
// the transparent canvas above it and use the same finite-distance projection.
window.terrainLayer=(()=>{
  let shared=null,failed=false,idle;
  function create(){
    const canvas=document.createElement("canvas");
    canvas.className="satellite-surface";
    canvas.setAttribute("aria-hidden","true");
    const gl=canvas.getContext("webgl2",{alpha:true,antialias:false,depth:false,stencil:false,powerPreference:"low-power"});
    if(!gl||gl.getParameter(gl.MAX_TEXTURE_SIZE)<4096)return null;
    const program=gl.createProgram();
    function shader(stage,code){
      const s=gl.createShader(stage);gl.shaderSource(s,code);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(program,s);gl.deleteShader(s);
    }
    shader(gl.VERTEX_SHADER,`#version 300 es
      out vec2 p;
      void main(){
        p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
        gl_Position=vec4(p,0.,1.);
      }`);
    shader(gl.FRAGMENT_SHADER,`#version 300 es
      precision highp float;
      uniform sampler2D earthMap, nearMap;
      uniform vec4 camera;
      uniform vec2 detail;
      in vec2 p;
      out vec4 color;
      void main(){
        float d2=dot(p,p);
        if(d2>1.)discard;
        float f=camera.z,c=camera.w;
        float z=(c*d2+f*f*sqrt(max(0.,1.-d2)))/(d2+f*f);
        vec2 xy=p*(c-z)/f;
        vec2 rot=vec2(cos(camera.y),sin(camera.y));
        float lat=degrees(asin(clamp(xy.y*rot.x+z*rot.y,-1.,1.)));
        float lon=mod(camera.x+degrees(atan(xy.x,z*rot.x-xy.y*rot.y))+540.,360.)-180.;
        vec2 uv=vec2((lon+180.)/360.,(90.-lat)/180.);
        vec3 col=texture(earthMap,uv,-.25).rgb;
        vec2 local=vec2((lon+11.)/32.,(59.-lat)/24.);
        vec2 mask=smoothstep(vec2(0.),vec2(.05),min(local,1.-local));
        vec3 region=texture(nearMap,local,-.45).rgb;
        float weight=detail.x*mask.x*mask.y;
        col=mix(col,region,weight);
        // Recover fine texture by comparing against a coarser mip level.
        vec3 soft=mix(texture(earthMap,uv,1.15).rgb,texture(nearMap,local,1.15).rgb,weight);
        col=clamp(col+.23*(col-soft),0.,1.);
        col=pow(col,vec3(.9))*vec3(1.02,1.08,1.13);
        float a=1.-smoothstep(1.-detail.y,1.,d2);
        color=vec4(col*a,a);
      }`);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const camera=gl.getUniformLocation(program,"camera"),detail=gl.getUniformLocation(program,"detail");
    const state={canvas,ready:false,detail:false,lost:false,refresh:null,fallback:null};
    function texture(index,name,file){
      const tex=gl.createTexture(),unit=gl.TEXTURE0+index;
      gl.activeTexture(unit);gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.uniform1i(gl.getUniformLocation(program,name),index);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,index?gl.CLAMP_TO_EDGE:gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));
      const img=new Image();img.decoding="async";
      img.onerror=()=>{if(!index)lose()};
      img.onload=()=>{
        if(state.lost)return;
        try{
          const max=gl.getParameter(gl.MAX_TEXTURE_SIZE);
          let source=img;
          if(img.width>max){
            source=document.createElement("canvas");source.width=max;source.height=Math.round(max*img.height/img.width);
            source.getContext("2d").drawImage(img,0,0,source.width,source.height);
          }
          gl.activeTexture(unit);gl.bindTexture(gl.TEXTURE_2D,tex);
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
          gl.generateMipmap(gl.TEXTURE_2D);
          if(gl.getError()!==gl.NO_ERROR)throw new Error("Texture upload failed");
          if(index)state.detail=true;else state.ready=true;
          state.refresh?.();
        }catch{if(!index)lose()}
      };
      img.src=globeImage(file);
    }
    function lose(){
      if(state.lost)return;
      state.lost=true;failed=true;canvas.remove();state.fallback?.();
    }
    canvas.addEventListener("webglcontextlost",lose);
    texture(0,"earthMap","earth");texture(1,"nearMap","europe-detail");
    state.paint=(pose,zoom,focal,cam)=>{
      gl.uniform4f(camera,pose[0],pose[1]*Math.PI/180,focal,cam);
      gl.uniform2f(detail,state.detail?Math.min(1,Math.max(0,zoom-1.5)):0,4/canvas.width);
      gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,3);
    };
    state.resize=(cx,cy,r,dpr)=>{
      const n=Math.min(2400,Math.ceil(2*r*Math.min(2.4,dpr*1.25)));
      if(canvas.width!==n){canvas.width=canvas.height=n;gl.viewport(0,0,n,n);}
      Object.assign(canvas.style,{width:2*r+"px",height:2*r+"px",left:cx-r+"px",top:cy-r+"px",
        borderRadius:"50%",boxShadow:"0 0 14px #48bdff66,0 0 54px #1671d16e"});
    };
    state.destroy=()=>{state.lost=true;gl.getExtension("WEBGL_lose_context")?.loseContext()};
    return state;
  }
  return {
    acquire(earth,refresh,fallback){
      if(failed)return null;
      clearTimeout(idle);
      try{shared ||= create();}catch{failed=true;return null;}
      if(!shared)return null;
      shared.refresh=refresh;shared.fallback=fallback;
      earth.prepend(shared.canvas);
      return shared;
    },
    release(){
      if(!shared)return;
      shared.canvas.remove();shared.refresh=shared.fallback=null;
      idle=setTimeout(()=>{shared?.destroy();shared=null},30000);
    }
  };
})();
