import { neuralPathTextureData } from './databaseNetwork.js';
/** Static arc-distance samples, in the existing native particle context. */
export function createNeuralPathTexture(gl){
 const old=gl.getParameter(gl.ACTIVE_TEXTURE);gl.activeTexture(gl.TEXTURE7);
 const texture=gl.createTexture(),{data,width,height}=neuralPathTextureData();gl.bindTexture(gl.TEXTURE_2D,texture);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,width,height,0,gl.RGBA,gl.FLOAT,data);
 gl.activeTexture(old);return texture;
}
