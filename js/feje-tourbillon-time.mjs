const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Manila',hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'});

export function manilaParts(date){
 const pieces={};for(const part of fmt.formatToParts(date))if(['hour','minute','second'].includes(part.type))pieces[part.type]=Number(part.value);
 return {...pieces,millisecond:date.getUTCMilliseconds()};
}
// Every modeled shaft returns to its starting orientation after this span.
export function movementSeconds({hour,minute,second,millisecond=0}){
 return (hour%12)*3600+minute*60+second+millisecond/1000;
}
