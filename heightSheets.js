// The first two planes store zigzagged mixed differences of the 16-bit
// heights. Some sheets also carry an independent 8-bit detail channel.
// Accumulate the horizontal difference along each row, then add the row
// above. Typed arrays restore the original unsigned wrap at both depths.
export function unpackHeight(bytes,width){
 const count=width*width,detail=bytes.length===count*3
 if(!detail&&bytes.length!==count*2)throw Error('Incomplete elevation sheet')
 const heights=new Uint16Array(count),pixels=new Uint8Array(count*(detail?4:2))
 for(let i=0,k=0,row=0;row<width;row++){
  let h=0,b=0
  for(let x=0;x<width;x++,i++){
   const q=bytes[i]|bytes[count+i]<<8
   h+=(q>>>1)^-(q&1)
   heights[i]=h+(row?heights[i-width]:0)
   pixels[k++]=heights[i]>>8
   pixels[k++]=heights[i]
   if(detail){
    b+=bytes[2*count+i]
    pixels[k]=b+(row?pixels[k-4*width]:0)
    pixels[k+1]=255;k+=2
   }
  }
 }
 return {heights,pixels,detail}
}
