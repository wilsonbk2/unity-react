// Editable artistic families. VDOT-inspired blue/orange were sampled from the
// supplied Unity PNG (#0055A4/#F28422), not certified as official brand values.
export const NEUTRALS = Object.freeze({ bg:'#08080E', track:'#19191F', surface:'#26252F', text:'#EEEFF5', muted:'#B9B5C6' });
export const rgb = hex => [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)/255);
export const hex = values => '#'+Array.from(values,x=>Math.round(Math.max(0,Math.min(1,x))*255).toString(16).padStart(2,'0')).join('');
const mix = (a,b,t) => hex(rgb(a).map((x,i)=>x+(rgb(b)[i]-x)*t));
function family(id,name,primary,secondary,highlight,artPrimary,artSecondary,deep,logoPrimary=secondary,logoSecondary=primary) {
  const home={primary:artPrimary,secondary:artSecondary,highlight,haze:mix(artSecondary,deep,.45),deep,
    cloudA:mix(artPrimary,highlight,.15),cloudB:mix(artSecondary,'#839CCF',.18)};
  const chaos={...home,primary:mix(artPrimary,'#829BCF',.18),secondary:artSecondary,
    highlight:mix(highlight,'#E5F1FF',.22)};
  return Object.freeze({id,name,primary,secondary,highlight,glow:primary,logoPrimary,logoSecondary,neutrals:NEUTRALS,
    scenes:{home,chaos,foundation:{protected:true},
      // Prepared profiles only. D5/D6 own integration with their final art.
      etl:{...home,primary:id==='violet'?'#B17AEF':home.primary,secondary:id==='violet'?'#89CAFC':mix(home.secondary,highlight,.24),hookOnly:false},database:{...chaos,primary:id==='violet'?'#AE78EF':chaos.primary,secondary:id==='violet'?'#7FBEF4':chaos.secondary,hookOnly:false},application:{...home,hookOnly:false},ecosystem:{...chaos,hookOnly:false}}});
}
export const THEMES=Object.freeze([
  family('violet','Violet / Graphite','#A78BFA','#C0A3EE','#F1EBFF','#AD92ED','#7D8BCF','#26223F'),
  family('vdot','Original VDOT','#83B9F0','#F2A56A','#FFF0DA','#5D9BDA','#F28422','#172B4C','#4080BB','#F28422'),
  family('christmas','Christmas','#8EC8AA','#D58C9B','#EBDAC0','#438A71','#B65B70','#1F3434'),
  family('halloween','Halloween','#F0AD76','#B398D9','#FFE0B3','#D5834C','#986FB5','#342039'),
  family('valentine','Valentine\'s Day','#EEB0C2','#CF8CA5','#FFE5ED','#D980A2','#A6567D','#392232'),
  family('patrick','St. Patrick\'s Day','#8CD1AF','#D9C58E','#EFF2D6','#52A983','#C8AC63','#15352D'),
  family('summer','Summer','#7EDDE0','#E8C479','#F4F4DC','#42C3CB','#DDB16C','#17363F'),
  family('winter','Winter','#B5D5EF','#B6B4DF','#F3F7FF','#91B9E4','#9C9BD6','#222E48'),
  family('fall','Fall','#E7B58B','#C99A91','#F4E0C0','#D89A58','#A36A86','#342337'),
]);
export const themeById=id=>THEMES.find(t=>t.id===id)||THEMES[0];
export function contrastInk(color) {
  const linear=rgb(color).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  const l=linear[0]*.2126+linear[1]*.7152+linear[2]*.0722;
  return (l+.05)/.053 > 1.05/(l+.05) ? '#100D19' : '#FFFFFF';
}
