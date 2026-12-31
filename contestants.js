// Fictional Aiguilles Open field. Each bib owns a physical ski, clothing
// palette, approach stance and a sequence matched to its own takeoffs.
const layout={trick:'backflip',layout:true},spin={trick:'360'},mute={trick:'360',grab:true}
const cross={trick:'grab'},spread={trick:'spread eagle'},flip={trick:'backflip',grab:true}
export const contestants=[
 {id:'pourrie',first:'Manon',last:'Viallet',country:'FRA',bib:14,line:'Couloir Est',woman:true,
  skis:'black-crows-atris-birdie',tuck:.34,tricks:[spin,layout,mute,{trick:'720'}],
  look:{coat:0x138999,navy:0x112f40,helmet:0xf2f6fa,accent:0xe9484a,pack:0x123446,hair:0x583027}},
 {id:'pourrie-west',first:'Albin',last:'Lind',country:'SWE',bib:27,line:'Couloir Ouest',woman:false,
  skis:'black-crows-atris',tuck:.10,tricks:[layout,spin,cross,flip,spread,mute],
  look:{coat:0x2869c5,navy:0x131f44,helmet:0xfacf37,accent:0xfad744,pack:0x1c2840,hair:0xc79554}},
 {id:'pourrie-ridge',first:'Wyatt',last:'Cole',country:'USA',bib:36,line:'La Crête',woman:false,
  skis:'dynastar-m-free-112',tuck:.22,tricks:[layout,mute,spread,flip],
  look:{coat:0xd54a27,navy:0x481d30,helmet:0x171d28,accent:0xffae5e,pack:0x272731,hair:0x503122}}
].map(skier=>({...skier,look:{...skier.look,bib:skier.bib}}))
