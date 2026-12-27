import './sofra-feature.mjs';

const roles = { Builder: 'builds', Scripter: 'scripting', Artist: 'art' };
const welcomeHint = 'psst… try /ban on me >:3';

// One short scene per fictional member. The state is scoped to this page.
export function scene(server, name, command, previous = {}, role) {
  const state = { ...previous };
  const me = name === 'Sofra';
  const pip = name === 'Pip';
  function result(channel, line, reply, aside = welcomeHint) {
    return { state, channel, line, reply, aside, command };
  }
  if (me) {
    if (command === 'welcome') return result('welcome', 'is already here', 'Welcome to '+server+', Sofra!! …wait a minute. That’s me.', 'nailed it (˶ᵔ ᵕ ᵔ˶)');
    const reaction = {
      role: 'I’m quite happy with my little APP badge, thank you ♡',
      warn: 'For what?! Excessive use of hearts? …okay, fair.',
      timeout: 'Ten whole minutes without me? You’d miss me by minute two.',
      kick: 'You’ll have to catch me first~',
      ban: 'You want me to ban myself? I even put a bow on that hammer for you. The betrayal!!'
    }[command];
    return result('mod-log', '· /'+command+' denied', 'Nuh-uh, you can’t use that on me. '+reaction, 'the audacity (¬_¬)');
  }
  if (state.removed && command === 'welcome') return result('mod-log', '· '+state.removed, name+' left the server. Restart to play this scene again.', 'just us now~');
  if (command === 'welcome') {
    const returning = state.joined;
    state.joined = true;
    return result('welcome', returning ? '· welcome replay' : 'joined the server',
      returning ? 'Oh, hi again '+name+'! Your seat’s still warm. Did you forget something? :3' :
      pip ? 'Pip!! Welcome to '+server+' ♡ Take a look around. And yes, the rules apply to cute people too.' :
      'Hiii Mochi, welcome to '+server+'!! I saved you a seat. You read the rules on your way in, right? ♡');
  }
  if (state.removed) return result('mod-log', '· /'+command+' skipped',
    name+' isn’t here anymore, silly. Pick another member or restart the demo.', 'just us now~');
  if (command === 'role') {
    if (!Object.hasOwn(roles, role)) return result('roles', '· /role',
      state.role ? name+' already has '+state.role+'. Wanna swap?' : 'What’s '+name+' working on? Pick a role and I’ll get the door ♡', 'tiny badge delivery!');
    state.role = role;
    return result(roles[role], '· /role '+role, 'All done!! '+name+' has the '+role+' role. See you in #'+roles[role]+' (˶ᵔ ᵕ ᵔ˶)', 'did I do good? ♡');
  }
  const reason = pip ? 'invite spam' : 'mass pings';
  const line = '· /'+command+' · '+reason;
  if (command === 'warn') {
    state.warnings = (state.warnings || 0) + 1;
    const reply = state.warnings > 1 ? 'Ehhh? '+name+', we just talked about this. Warning #'+state.warnings+'. My nice voice is getting tired >:3' :
      pip ? 'Pip, that’s three invites in a row. This is your warning. Let’s leave the links in your pocket, hm?' :
      'Mochi, you pinged everyone. Everyone heard you. Even my ears are ringing. That’s a warning >:3';
    return result('mod-log', line, reply, 'i’m counting…');
  }
  if (command === 'timeout') {
    if (state.quiet) return result('mod-log', line, 'Shhh… '+name+' is already in timeout. Let’s enjoy the quiet.', 'peace at last~');
    state.quiet = true;
    return result('mod-log', line, (state.warnings ? 'I did warn you, ' : 'Okay, ')+name+'. Ten minutes of quiet time. Go get a snack, I’ll watch the chat ♡', 'shhh… (－ω－) zzZ');
  }
  state.removed = command === 'kick' ? 'kicked' : 'banned';
  if (command === 'kick') return result('mod-log', line, 'Out you go, '+name+'! You can come back with an invite. Bring your manners this time :3', 'and… boop!');
  return result('mod-log', line, 'Bye-bye, '+name+'~ '+(state.warnings || state.quiet ? 'I gave you a chance. ' : '')+'You’re banned. Now where did I put the ribbon for my hammer?', 'bonk! ♡');
}

function mount() {
  const $ = id => document.getElementById('sf-'+id);
  const group = document.querySelector('.sf-servers');
  const servers = [...group.children];
  const member = $('member'), reply = $('reply');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const sessions = new Map();
  let active = servers[0];

  function render() {
    const session = sessions.get(active);
    const { name, current } = session;
    member.value = name;
    for (const button of servers) button.setAttribute('aria-pressed', String(button === active));
    $('channel').textContent = current.channel;
    $('who').textContent = '@'+name;
    $('line').textContent = current.line;
    $('aside').textContent = current.aside;
    reply.textContent = current.reply;
    $('roles').hidden = current.channel !== 'roles';
    for (const button of $('actions').children) {
      button.classList.toggle('chosen', button.dataset.command === current.command);
    }
    if (!reduced.matches) {
      reply.animate?.([{ opacity: .25, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }], {duration: 210});
      $('aside').animate?.([{ transform: 'scale(.9) rotate(-4deg)' }, { transform: 'none' }], {duration: 280});
    }
  }
  function run(command, role) {
    const session = sessions.get(active);
    const name = member.value;
    session.name = name;
    session.current = scene(active.textContent, name, command, session.members.get(name), role);
    session.members.set(name, session.current.state);
    render();
  }
  function reset() {
    sessions.set(active, {members: new Map()});
    member.value = 'Mochi';
    run('welcome');
  }
  for (const button of servers) button.addEventListener('click', () => {
    active = button;
    if (sessions.has(active)) render();
    else reset();
  });
  for (const button of $('actions').children) button.addEventListener('click', () => {
    run(button.dataset.command);
    if (!$('roles').hidden) $('roles').firstElementChild.focus({preventScroll:true});
  });
  for (const button of $('roles').children) button.addEventListener('click', () => {
    run('role', button.textContent);
    $('actions').querySelector('[data-command="role"]').focus({preventScroll:true});
  });
  member.addEventListener('change', () => run('welcome'));
  $('reset').addEventListener('click', reset);
  group.hidden = $('controls').hidden = $('reset').hidden = false;
  reset();
  const copy=$('copy');
  if(navigator.clipboard?.writeText){
    copy.hidden=false;
    let timer;
    copy.addEventListener('click',async()=>{
      try{
        await navigator.clipboard.writeText('Sofra#0986');
        $('feedback').textContent='Copied!';
      }catch{$('feedback').textContent='Select the name to copy';}
      clearTimeout(timer);timer=setTimeout(()=>{$('feedback').textContent='';},2600);
    });
  }
}
if(typeof document!=='undefined')mount();
