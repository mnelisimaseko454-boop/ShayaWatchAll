// ===== SHAYA WATCH BOT - FULL - v6 - PROFITABLE COINS-ONLY - NO SUPABASE =====
// Bot: @ShayaWatchAllBot | Giga 9114 + Offerwall 9114 + OnclickA 472254
// MODEL LIKE SHAYAEARN / CASHFREEWORLD: Earn Coins ONLY -> Convert Coins to Cash -> Withdraw Cash
// Watch 2 Ads = +5 Coins | Quiz +2 | Daily +20 | Checkin 5-100 | Spin 2-50 | Convert 1000 Coins = R2.50 / $0.25 | Min Withdraw 20,000 Coins = R50 / $5
// Offerwall: User gets 30% in Coins, You keep 70% cash = PROFIT (was 50/50)
// VIP OPTION B: 5 Coins / Task for ALL Levels • +10 Ads/Day per Level • Cap 20 Tasks/Day • VIP 30 Days • 70/30
// VIP / Topup 70/30: Coins = Price x 120 (SA) — user gets 30% value, you keep 70%
// Quiz 500 + Giga fallback are in frontend (index.html) — backend quiz-earn kept for compatibility
const express = require('express');
const fs = require('fs');
const path = require('path');
const { Telegraf } = require('telegraf');
const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
const PORT = process.env.PORT || 3000;
const BOT_TOKEN = process.env.BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || '';
const WEBAPP_URL = process.env.WEBAPP_URL || 'https://shayawatchall.onrender.com';
const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY || '';
const ADMIN_ID = parseInt(process.env.ADMIN_ID || '0');
const GROUP_URL = 'https://t.me/ShayaEarnNetwork';
const TOPUP_ACCOUNT = '1893275807';

// ===== db.json - LIKE OTHERS =====
const DB_FILE = path.join(__dirname, 'db.json');
let db = { users: {}, withdrawals: [], vipRequests: [], offerwallRewards: [] };
try{ if(fs.existsSync(DB_FILE)) db = JSON.parse(fs.readFileSync(DB_FILE,'utf8')); }catch(e){}
if(!db.users) db.users = {};
if(!db.withdrawals) db.withdrawals = [];
if(!db.vipRequests) db.vipRequests = [];
if(!db.offerwallRewards) db.offerwallRewards = [];
function saveDb(){ try{ fs.writeFileSync(DB_FILE, JSON.stringify(db)); }catch(e){ console.log('saveDb failed', e.message); } }

let USDT_TO_ZAR = 16.59;
let lastRateFetch = 0;
async function refreshRate(){
  const now = Date.now();
  if(now - lastRateFetch < 30*60*1000) return USDT_TO_ZAR;
  try{ const r = await fetch('https://api.exchangerate-api.com/v4/latest/USD'); const d = await r.json(); if(d && d.rates && d.rates.ZAR){ USDT_TO_ZAR = parseFloat(d.rates.ZAR); lastRateFetch = now; } }catch(e){}
  return USDT_TO_ZAR;
}
refreshRate(); setInterval(refreshRate, 30*60*1000);
function todayStr(){ return new Date().toISOString().slice(0,10); }
function giveText(coins){ return coins ? '+'+coins+' Coins' : 'Nothing'; }
function giveLine(coins){ return coins ? coins+' Coins' : 'Nothing'; }
const MIN_WITHDRAW_USA = 5;
const LEVEL_NAMES = ['Free','Starter','Bronze','Bronze+','Silver','Silver+','Gold','Gold+','Platinum','Platinum+','Diamond','Diamond+','Ruby','Ruby+','Emerald','Emerald+','Sapphire','Sapphire+','Master','KING'];
const LEVEL_STARS = [0,10,20,35,50,75,100,130,170,210,260,320,380,450,550,650,800,1000,1300,2000];
// ✅ 70/30: VIP Coins = Price x 120 — VIP_PRICES_R x 120. You keep 70%, user gets 30% value.
const VIP_PRICES_R = [0,29,49,79,99,149,199,249,299,399,499,599,699,799,999,1199,1399,1599,1799,1999];
const LEVEL_COINS = VIP_PRICES_R.map(function(p){ return Math.round(p*120); });
const LEVEL_QUIZ = [2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2];
// ✅ OPTION B: Ads/Day = 10 x Level, capped at 20 — L1:10, L2+:20 (was 10 for all / 10 x Level up to 200)
function levelAds(level){ return Math.min(20, 10 * Math.max(1, Math.min(20, parseInt(level||1)||1))); }
function vipAdLimit(level){ return levelAds(level); }
// ✅ OPTION B: Task Coins = 5 for ALL levels (was 5 x Level)
function vipTaskCoins(){ return 5; }
function levelMinCoins(level){ return 20000; }
function levelMinRand(level){ return 50; }
const LEVELS = {};
for(let i=0;i<20;i++){ const lvl=i+1; LEVELS[lvl] = { name: LEVEL_NAMES[i], starsCost: LEVEL_STARS[i], coinsCost: LEVEL_COINS[i], adReward: 5, adCashSA: 0, adUSD: 0, withdrawMin: 20000, quizReward: 2, adLimit: levelAds(lvl), minWithdrawUSDT: 5, minWithdrawSA: 50, minWithdrawUSA: 5 }; }
function getLevel(u){ return LEVELS[u.level || 1]; }
function getVipName(u){ return (LEVELS[u.level || 1] && LEVELS[u.level || 1].name || 'FREE').toUpperCase(); }
function curFor(u){ return u && u.region==='USA' ? '$' : 'R'; }
function minLabelFor(u){ return u && u.region==='USA' ? '$5' : 'R50'; }
function perAdLabelFor(u){ return '+5 Coins'; }
function coinRate(u){ return u && u.region==='USA' ? 0.00025 : 0.0025; }
const QUIZ_UNLOCK_ADS = 10;
// ✅ 70/30 Topup: Coins = Price x 120 — R29=3480, R79=9480, R179=21480, R349=41880, R699=83880. You keep 70%.
const TOPUP_PACKAGES = [
  { id:'p29', coins:3480, price:29, label:'R29 - 3480 Coins ONLY' },
  { id:'p79', coins:9480, price:79, label:'R79 - 9480 Coins ONLY' },
  { id:'p179', coins:21480, price:179, label:'R179 - 21480 Coins ONLY' },
  { id:'p349', coins:41880, price:349, label:'R349 - 41880 Coins ONLY' },
  { id:'p699', coins:83880, price:699, label:'R699 - 83880 Coins ONLY' },
];
// ✅ 70/30 Buy Coins: Coins = Price x 120
const BUY_COINS_PACKAGES = [
  { id:'c500', coins:2400, price:20, label:'2400 Coins - R20' },
  { id:'c1500', coins:6000, price:50, label:'6000 Coins - R50' },
  { id:'c5000', coins:18000, price:150, label:'18000 Coins - R150' },
  { id:'c15000', coins:48000, price:400, label:'48000 Coins - R400' },
];
const ALL_BUY_PACKAGES = TOPUP_PACKAGES.concat(BUY_COINS_PACKAGES);
// NOTE: Frontend quiz is 500 different questions (generated in index.html). This backend QUIZ is legacy / fallback only.
const QUIZ = [
  {q:'What is the capital of South Africa?', options:['Cape Town','Pretoria','Durban','Joburg'], answer:1},
  {q:'Which currency does SA use?', options:['Dollar','Rand','Naira','Kwacha'], answer:1},
  {q:'What is 15 + 27?', options:['40','42','45','32'], answer:1},
  {q:'Which province is Durban in?', options:['Gauteng','Limpopo','KwaZulu-Natal','Free State'], answer:2},
  {q:'What colour is in the SA flag?', options:['Red','Blue','Green','All of these'], answer:3},
];
const OFFERWALL = [
  {id:'join_group', title:'Join Shaya Earn Network', reward:20},
  {id:'invite_1', title:'Invite 1 Friend', reward:50},
  {id:'ads_10', title:'Watch 10 Ads', reward:30},
  {id:'ads_50', title:'Watch 50 Ads', reward:100},
];
const tasksList = [
  { id: 1, title: 'Join Shaya Earn Network', link: GROUP_URL, reward_cash: 0, reward_coins: 20, type: 'join_group', desc: 'Join the group, then Claim' },
  { id: 2, title: 'Invite 3 Friends', link: 'https://t.me/ShayaWatchAllBot', reward_cash: 0, reward_coins: 50, type: 'invite_3', desc: 'Invite 3 friends with your link' },
  { id: 3, title: 'Share Shaya Watch on WhatsApp', link: 'https://t.me/ShayaWatchAllBot', reward_cash: 0, reward_coins: 10, type: 'share_whatsapp', desc: 'Share to WhatsApp, then Claim' },
];
const users = new Map(Object.entries(db.users || {}));
const withdrawals = db.withdrawals;
const vipRequests = db.vipRequests;
const offerwallRewards = db.offerwallRewards;
function parseTopupCallback(data, prefix){
  const rest = data.replace(prefix, '');
  const lastUnd = rest.lastIndexOf('_');
  if(lastUnd === -1) return { userId: rest, packageId: '' };
  return { userId: rest.slice(0, lastUnd), packageId: rest.slice(lastUnd+1) };
}
function findUserByAnyId(searchId){
  const s = String(searchId||'').trim();
  if(!s) return null;
  if(users.has(s)) return users.get(s);
  if(db.users[s]) return db.users[s];
  for(let kv of users){
    const u = kv[1];
    if(String(u.id)===s || String(u.user_id)===s || String(u.device_id||'')===s) return u;
  }
  for(let k in db.users){
    const u = db.users[k];
    if(String(u.id)===s || String(u.user_id)===s) return u;
  }
  return null;
}
function parseVipCallback(data, prefix){
  const rest = data.replace(prefix, '');
  const lastUnd = rest.lastIndexOf('_');
  if(lastUnd === -1) return { userId: rest, level: 2 };
  return { userId: rest.slice(0, lastUnd), level: parseInt(rest.slice(lastUnd+1)) || 2 };
}
async function getUser(id){
  const key = String(id);
  if(users.has(key)) return users.get(key);
  if(db.users[key]){ users.set(key, db.users[key]); return db.users[key]; }
  return null;
}
async function createUser(id, data){
  data = data || {};
  const key = String(id);
  const region = data.region || 'SA';
  const u = { id: key, user_id: parseInt(id) || null, username: data.username || '', first_name: data.first_name || data.name || 'friend', name: data.first_name || data.name || 'friend', region: region, currency: region==='USA'?'$':'R', balance:0, coins:0, points:0, level:1, total_ads:0, referrals:0, streak:0, total_earned:0, vip_level:'FREE', vip_until:null, vipExpiresAt:null, dailyAds:0, dailyDate:todayStr(), lastDaily:null, lastCheckin:null, lastQuiz:0, lastAd:0, adsToday:0, lastAdDay:'', tasksDone:[], completedTasks:[], staticDone:[], spinUsed:{}, pendingTopup:null, pendingWithdraw:null, device_id:data.device_id || null, unlockedLevels:[1], levelExpiresAt:0, referred_by: data.referred_by || null, referralPaid:false };
  users.set(key, u); db.users[key]=u; saveDb();
  return u;
}
async function getUserAsync(id, name, extra){
  extra = extra || {};
  let u = await getUser(id);
  if(!u) u = await createUser(id, { first_name: name, name: name, device_id: extra.device_id, referred_by: extra.referred_by });
  if(name) { u.name = name; u.first_name = name; }
  if(extra.device_id) u.device_id = extra.device_id;
  // ✅ OPTION B: VIP 30-day expiry — expired -> back to L1 (was L-1)
  if(u.level>1 && u.levelExpiresAt && Date.now()>u.levelExpiresAt){
    u.level = 1; u.levelExpiresAt = 0; u.vip_level = getVipName(u); u.vipExpiresAt = null;
    await updateUser(u.id, { level: u.level, levelExpiresAt: 0, vip_level: u.vip_level, vipExpiresAt: null });
  }
  if(u.dailyDate!==todayStr()){ u.dailyAds=0; u.dailyDate=todayStr(); }
  if(u.vip_level!=='FREE' && u.vip_until){ if(new Date(u.vip_until) < new Date()){ u.vip_level='FREE'; u.vip_until=null; } }
  return u;
}
async function updateUser(id, patch){
  let u = users.get(String(id)) || await getUser(id);
  if(!u) u = findUserByAnyId(id);
  if(!u) return null;
  Object.assign(u, patch); users.set(String(u.id), u); db.users[String(u.id)]=u; saveDb(); return u;
}
function formatUserForFrontend(u){
  if(u.dailyDate!==todayStr()){ u.dailyAds=0; u.dailyDate=todayStr(); }
  const lvl = getLevel(u);
  // ✅ OPTION B: dailyLimit = L1:10, L2+:20, cap 20 (was 10 for all)
  const dailyLimit = vipAdLimit(u.level || 1);
  const perAd = { cash: 0, coins: 5, usd: 0, dailyLimit: dailyLimit, minWithdrawUSDT: 5 };
  const dailyAds = u.dailyAds || 0, dailyLeft = Math.max(0, dailyLimit-dailyAds);
  const usdtBal = u.region==='SA' ? (u.balance/USDT_TO_ZAR) : u.balance;
  return { id: u.id, user_id: u.user_id || u.id, username: u.username, first_name: u.first_name, name: u.name, region: u.region, currency: u.currency, balance: u.balance, coins: u.coins, points: 0, level: u.level, total_ads: u.total_ads, referrals: u.referrals, streak: u.streak, total_earned: u.total_earned, vip_level: getVipName(u), vipBadge: getVipName(u), vip_until: u.vip_until, vipExpiresAt: u.vipExpiresAt || u.vip_until || null, levelName: lvl.name, perAd: perAd, dailyLimit: dailyLimit, dailyAds: dailyAds, dailyLeft: dailyLeft, minWithdrawUSDT: 5, minCash: 50, minLabel: u.region==='SA'?'R50':'$5', usdtToZar: USDT_TO_ZAR, usdtBalance: parseFloat(usdtBal.toFixed(4)), unlockedLevels: u.unlockedLevels || [1], levelExpiresAt: u.levelExpiresAt || 0, expiresInDays: u.levelExpiresAt? Math.max(0, Math.ceil((u.levelExpiresAt-Date.now())/(1000*60*60*24))):0, withdrawMin: 20000, quizUnlocked: (u.total_ads||0)>=QUIZ_UNLOCK_ADS, quizNeed: Math.max(0, QUIZ_UNLOCK_ADS-(u.total_ads||0)) };
}
function getPerAd(u){ return { cash:0, coins:5, usd:0, dailyLimit: vipAdLimit(u.level || 1), minWithdrawUSDT:5 }; }
function verifyWalletCFW(method, wallet){
  wallet = (wallet||'').trim();
  if(!wallet) return {valid:false, error:'Enter wallet'};
  method = method||'';
  if(method.indexOf('Capitec')>=0 || method.indexOf('Bank')>=0 || method==='capitec'){
    if(!/^\d{10}$/.test(wallet)) return {valid:false, error:'Capitec must be 10 digits. You typed '+wallet.length+' digits.'};
    return {valid:true, details:'Capitec '+wallet+' verified'};
  }
  if(method.indexOf('Gram')>=0){
    if(!wallet.startsWith('UQ') || wallet.length!==48) return {valid:false, error:'Gram must be 48 chars starting UQ... You typed '+wallet.length+' chars.'};
    return {valid:true, details:'Gram '+wallet.slice(0,6)+'... verified'};
  }
  if(method.indexOf('Tron')>=0 || method.indexOf('Tether')>=0 || method.indexOf('USDT')>=0){
    if(wallet.startsWith('UQ')) return {valid:true, details:'Walt Dollars verified'};
    if(!wallet.startsWith('T') || wallet.length!==34) return {valid:false, error:'Tron/USDT must be 34 chars starting T... You typed '+wallet.length+' chars.'};
    return {valid:true, details:'Tron/USDT '+wallet.slice(0,6)+'... verified'};
  }
  if(method.indexOf('Dollars')>=0){
    if(!wallet.startsWith('UQ')) return {valid:false, error:'Walt Dollars must start with UQ...'};
    return {valid:true, details:'Walt Dollars verified'};
  }
  return {valid:true, details:'Wallet verified'};
}
let bot = null;
if(BOT_TOKEN){ try{ bot = new Telegraf(BOT_TOKEN); console.log('Bot created - Shaya Watch Bot'); }catch(e){ console.log('Bot create failed', e.message); } }
app.get('/health', function(req,res){ res.json({ok:true, bot:'Shaya Watch Bot', time:new Date().toISOString()}); });
app.get('/api/version', function(req,res){ res.json({version:'shaya-watch-bot-v6-profitable-coins-only', giga:'9114', onclicka:'472254', minSA:'R50', minUSA:'$5', minCoins:20000, withdraw:'CASH BALANCE ONLY - Convert First', perAd:'+5 Coins per 2 ads', convert:'1000 Coins = R2.50 / $0.25', adMode:'2-in-1', coins:'Cash or VIP', vip:'Coins / Stars ONLY'}); });
app.get('/', function(req,res){ res.sendFile(path.join(__dirname, 'public', 'index.html')); });
app.get('/api/rate', async function(req,res){ const r = await refreshRate(); res.json({usdtToZar:r, usdt:1, zar:r, usd:1}); });
app.get('/api/convert-usdt', async function(req,res){ const usdt=parseFloat(req.query.usdt || 0); const r=await refreshRate(); res.json({usdt:usdt, zar:(usdt*r).toFixed(2), usd:usdt.toFixed(2), rate:r, usdtToZar:r}); });
app.get('/api/vip-plans', async function(req,res){ const region=req.query.region || 'SA'; const out={}; for(let i=1;i<=20;i++){ const l=LEVELS[i]; out[l.name]= { name:l.name, level:i, perAdCoins:5, perAdCash:0, dailyLimit: vipAdLimit(i), minWithdrawUSDT:5, days:30, stars:l.starsCost, coinsCost:l.coinsCost, withdrawMin:20000, minRand:50 }; } res.json(out); });
app.get('/api/user/:id', async function(req,res){ const u = await getUserAsync(req.params.id, null); if(!u) return res.json({error:'user not found - send /start in bot first'}); res.json(formatUserForFrontend(u)); });
app.post('/api/sync', async function(req,res){ const b=req.body; let u = await getUserAsync(b.user_id, null); const patch={}; if(b.balance!==undefined) patch.balance=parseFloat(b.balance); if(b.coins!==undefined) patch.coins=parseInt(b.coins); if(b.total_ads!==undefined) patch.total_ads=parseInt(b.total_ads); if(b.referrals!==undefined) patch.referrals=parseInt(b.referrals); if(b.streak!==undefined) patch.streak=parseInt(b.streak); if(b.region){ patch.region=b.region; patch.currency=b.region==='USA'?'$':'R'; } if(b.vip_level) patch.vip_level=b.vip_level; const updated = await updateUser(u.id, patch); res.json({success:true, user:formatUserForFrontend(updated)}); });
app.post('/api/set-region', async function(req,res){ const b=req.body; if(b.region!=='SA' && b.region!=='USA') return res.json({error:'Invalid region'}); let u = await getUserAsync(b.user_id, null); if(u.region===b.region) return res.json({success:true, user:formatUserForFrontend(u)}); const rate=await refreshRate(); const oldRegion=u.region, oldBalance=u.balance; let newBalance=oldBalance; if(oldRegion==='SA'&&b.region==='USA') newBalance=oldBalance/rate; else if(oldRegion==='USA'&&b.region==='SA') newBalance=oldBalance*rate; const updated=await updateUser(u.id, {region:b.region, currency:b.region==='USA'?'$':'R', balance:parseFloat(newBalance.toFixed(2))}); res.json({success:true, user:formatUserForFrontend(updated)}); });
app.post('/api/set-name', async function(req,res){ const b=req.body; let u=await getUserAsync(b.user_id, b.name||null); if(b.name) await updateUser(u.id, {name:b.name, first_name:b.name}); res.json({success:true}); });
app.post('/api/verify-wallet', async function(req,res){
  const v = verifyWalletCFW(req.body.method||'', req.body.wallet||'');
  if(!v.valid) return res.json(v);
  res.json(v);
});
app.post('/api/verify-topup', async function(req,res){
  const pkg = ALL_BUY_PACKAGES.find(function(p){ return p.id===req.body.packageId; });
  if(!pkg) return res.json({valid:false, error:'Package not found'});
  res.json({valid:true, details:'Topup '+pkg.label+' - Proof "'+(req.body.txHash||req.body.proof||'').slice(0,12)+'..." - Admin check Capitec '+TOPUP_ACCOUNT+' manually'});
});
app.post('/api/watch', async function(req,res){
  const u0=req.body; let u=await getUserAsync(u0.user_id, null);
  if(u0.adCount!==undefined && parseInt(u0.adCount)<2) return res.json({error:'Watch 2 ads first! 2 Ads = 1 Reward. You watched '+(u0.adCount||0)+'/2.'});
  if(u.dailyDate!==todayStr()){ u.dailyAds=0; u.dailyDate=todayStr(); }
  // ✅ OPTION B: cap 20 — L1:10, L2+:20 (was 10 for all)
  const dailyLimit = vipAdLimit(u.level || 1);
  if((u.dailyAds||0)>=dailyLimit) return res.json({error:'Daily limit reached! '+dailyLimit+'/day. Come back tomorrow.', dailyAds:u.dailyAds, dailyLimit:dailyLimit});
  const updated=await updateUser(u.id, { coins: u.coins+5, total_ads:(u.total_ads||0)+1, dailyAds:(u.dailyAds||0)+1, dailyDate:todayStr(), lastAd:Date.now(), adsToday:(u.adsToday||0)+1, lastAdDay:todayStr() });
  if(updated.total_ads===10 && u.referred_by && !u.referralPaid){
    try{
      let ref = await getUser(u.referred_by);
      if(ref){
        await updateUser(ref.id, {coins: ref.coins+50, referrals: ref.referrals+1});
        await updateUser(u.id, {referralPaid:true});
      }
    }catch(e){}
  }
  res.json({success:true, earnedCash:0, earnedCoins:5, dailyAds:updated.dailyAds, dailyLimit:dailyLimit, dailyLeft:dailyLimit-updated.dailyAds, balance:updated.balance, adMode:'2-in-1'});
});
app.post('/api/earn', async function(req,res){
  const b=req.body;
  const id = b.userId || b.user_id;
  const u = await getUserAsync(id, b.name, {device_id:b.device_id});
  const lvl=getLevel(u);
  if(b.action==='balance') return res.json({coins:u.coins, totalEarned:u.total_earned, adsWatched:u.total_ads, level:u.level||1, levelName:lvl.name, points:0, tasks:OFFERWALL, tasksDone:u.tasksDone, quizUnlocked:(u.total_ads||0)>=QUIZ_UNLOCK_ADS, quizNeed:Math.max(0,QUIZ_UNLOCK_ADS-(u.total_ads||0)), withdrawMin:20000, unlockedLevels:u.unlockedLevels||[1], levelExpiresAt:u.levelExpiresAt||0, expiresInDays:u.levelExpiresAt?Math.max(0,Math.ceil((u.levelExpiresAt-Date.now())/(1000*60*60*24))):0});
  if(b.action==='ad'){
    if(b.adCount!==undefined && parseInt(b.adCount)<2) return res.json({coins:u.coins, msg:'Watch 2 ads first! 2 Ads = 1 Reward.'});
    if(u.dailyDate!==todayStr()){ u.dailyAds=0; u.dailyDate=todayStr(); }
    // ✅ OPTION B: cap 20 — L1:10, L2+:20
    const dailyLimit = vipAdLimit(u.level || 1);
    if((u.dailyAds||0)>=dailyLimit) return res.json({coins:u.coins, msg:'Daily limit '+dailyLimit+' reached. Come back tomorrow!'});
    if(Date.now()-(u.lastAd||0)<10000) return res.json({coins:u.coins, msg:'Wait 10 sec'});
    const upd=await updateUser(u.id, {coins:u.coins+5, total_ads:u.total_ads+1, dailyAds:u.dailyAds+1, dailyDate:todayStr(), lastAd:Date.now(), adsToday:(u.adsToday||0)+1, lastAdDay:todayStr()});
    return res.json({coins:upd.coins, msg:'+5 Coins! Balance: '+upd.coins+' coins'});
  }
  if(b.action==='quiz'){
    if((u.total_ads||0)<QUIZ_UNLOCK_ADS) return res.json({coins:u.coins, msg:'Quiz Locked! Watch '+(QUIZ_UNLOCK_ADS-(u.total_ads||0))+' more ads.', locked:true});
    if(Date.now()-(u.lastQuiz||0)<20*60*60*1000) return res.json({coins:u.coins, msg:'Already played today'});
    return res.json({coins:u.coins, quiz:QUIZ});
  }
  if(b.action==='quiz_done'){
    if((u.total_ads||0)<QUIZ_UNLOCK_ADS) return res.json({coins:u.coins, msg:'Quiz locked. Watch 10 ads first.'});
    if(Date.now()-(u.lastQuiz||0)<20*60*60*1000) return res.json({coins:u.coins, msg:'Already played today'});
    const upd = b.score>=3 ? await updateUser(u.id, {coins:u.coins+2, lastQuiz:Date.now()}) : await updateUser(u.id, {lastQuiz:Date.now()});
    return res.json({coins:upd.coins, msg: b.score>=3 ? 'Score '+b.score+'/5. +2 coins!' : 'Score '+b.score+'/5. Need 3+ to earn.'});
  }
  if(b.action==='offerwall'){
    const task=OFFERWALL.find(function(t){ return t.id===b.taskId; });
    if(!task) return res.json({coins:u.coins, msg:'Task not found'});
    if((u.tasksDone||[]).indexOf(b.taskId)!==-1) return res.json({coins:u.coins, msg:'Already claimed'});
    if(b.taskId==='ads_10' && (u.total_ads||0)<10) return res.json({coins:u.coins, msg:'Watch 10 ads first. You have '+u.total_ads});
    if(b.taskId==='ads_50' && (u.total_ads||0)<50) return res.json({coins:u.coins, msg:'Watch 50 ads first. You have '+u.total_ads});
    if(b.taskId==='invite_1' && (u.referrals||0)<1) return res.json({coins:u.coins, msg:'Invite 1 friend first'});
    const upd=await updateUser(u.id, {tasksDone:(u.tasksDone||[]).concat([b.taskId]), coins:u.coins+task.reward});
    return res.json({coins:upd.coins, msg:task.title+' +'+task.reward+' coins!'});
  }
  res.json({coins:u.coins});
});
app.post('/api/daily', async function(req,res){
  const u0=req.body; let u=await getUserAsync(u0.user_id, null);
  if(u.lastDaily===todayStr()) return res.json({error:'Already claimed today!'});
  const updated=await updateUser(u.id, {coins:u.coins+20, streak:(u.streak||0)+1, lastDaily:todayStr()});
  res.json({success:true, bonusCash:0, bonusCoins:20, streak:updated.streak, balance:updated.balance});
});
app.post('/api/quiz-earn', async function(req,res){
  const u = await getUserAsync(req.body.user_id, null);
  const add = Math.min(10, parseInt(req.body.coins||0));
  if(add<=0) return res.json({success:false, coins:u.coins});
  const upd = await updateUser(u.id, {coins:u.coins+add});
  res.json({success:true, coins:upd.coins});
});
app.post('/api/checkin', async function(req,res){
  const u = await getUserAsync(req.body.user_id, null);
  if(u.lastCheckin===todayStr()) return res.json({success:false, error:'Already claimed today!'});
  const CHECKIN=[5,10,15,20,30,50,100];
  const day = Math.min(6, u.streak||0);
  const reward = CHECKIN[day];
  const upd = await updateUser(u.id, {coins:u.coins+reward, streak:(u.streak||0)+1, lastCheckin:todayStr()});
  res.json({success:true, reward:reward, coins:upd.coins});
});
app.post('/api/spin', async function(req,res){
  const u = await getUserAsync(req.body.user_id, null);
  const today = todayStr();
  const key = 'spin_'+today;
  const used = u.spinUsed && u.spinUsed[key] ? u.spinUsed[key] : 0;
  if(used>=5) return res.json({success:false, error:'No spins left today.'});
  const prizes=[2,5,10,20,50,2,5,10];
  const prize = prizes[Math.floor(Math.random()*prizes.length)];
  const spinUsed = Object.assign({}, u.spinUsed||{}); spinUsed[key]=used+1;
  const upd = await updateUser(u.id, {coins:u.coins+prize, spinUsed:spinUsed});
  res.json({success:true, prize:prize, coins:upd.coins});
});
app.post('/api/static-task', async function(req,res){
  const u = await getUserAsync(req.body.user_id, null);
  const tid = String(req.body.taskId||'');
  const reward = Math.min(20, parseInt(req.body.reward||5));
  const done = u.staticDone||[];
  if(done.indexOf(tid)!==-1) return res.json({success:false, error:'Already claimed.'});
  const upd = await updateUser(u.id, {coins:u.coins+reward, staticDone:done.concat([tid])});
  res.json({success:true, reward:reward, coins:upd.coins});
});
app.post('/api/convert', async function(req,res){
  const u0=req.body; let u=await getUserAsync(u0.user_id, null);
  if((u.coins||0)<1000) return res.json({error:'Need 1000 Coins. You have '+u.coins+'.'});
  const thousands=Math.floor(u.coins/1000);
  const rate = u.region==='USA' ? 0.25 : 2.50;
  const cashValue = thousands*rate;
  const updated=await updateUser(u.id, {balance:parseFloat((u.balance+cashValue).toFixed(2)), coins:u.coins-(thousands*1000)});
  res.json({success:true, converted:parseFloat(cashValue.toFixed(2)), balance:updated.balance});
});
app.post('/api/vip', async function(req,res){
  const b=req.body;
  const id=b.userId || b.user_id; const u=await getUserAsync(id, b.name, {device_id:b.device_id});
  if(b.action==='info') return res.json({level:u.level||1, levelName:getLevel(u).name, vip_level:getVipName(u), points:0, coins:u.coins, balance:u.balance, levels:LEVELS, packages:TOPUP_PACKAGES, buyCoins:BUY_COINS_PACKAGES, buyPoints:[], buyCoinsStars:[], buyPointsStars:[], unlockedLevels:u.unlockedLevels||[1], levelExpiresAt:u.levelExpiresAt||0, expiresInDays:u.levelExpiresAt?Math.max(0,Math.ceil((u.levelExpiresAt-Date.now())/(1000*60*60*24))):0, topupAccount:TOPUP_ACCOUNT, minSA:50, minUSA:5, vipExpiresAt:u.vipExpiresAt || null});
  if(b.action==='levelup'){
    const target=Number(b.targetLevel); const lvl=LEVELS[target];
    if(!lvl) return res.json({msg:'Invalid level'});
    const unlocked=u.unlockedLevels||[1]; const isUnlocked=unlocked.indexOf(target)!==-1; const isNext=target===(u.level||1)+1;
    if(!isNext && !isUnlocked) return res.json({msg:'Cant jump! Buy Level '+((u.level||1)+1)+' first. Unlocked: '+unlocked.join(', ')});
    if(target<=(u.level||1)) return res.json({msg:'Already this level or higher'});
    if(b.payWith==='coins'){ if((u.coins||0)<lvl.coinsCost) return res.json({msg:'Need '+lvl.coinsCost+' Coins. You have '+(u.coins||0)+'.'}); await updateUser(u.id, {coins:u.coins-lvl.coinsCost}); }
    else return res.json({msg:'Choose Coins. Stars = pay in Telegram with /vip'});
    const newUnlocked=[]; const allUnlock=(u.unlockedLevels||[1]).concat([target, target<20?target+1:target]); allUnlock.forEach(function(x){ if(newUnlocked.indexOf(x)===-1) newUnlocked.push(x); });
    const upd=await updateUser(u.id, {level:target, vip_level:lvl.name.toUpperCase(), vip_until:new Date(Date.now()+30*24*60*60*1000).toISOString().slice(0,10), vipExpiresAt:new Date(Date.now()+30*24*60*60*1000).toISOString(), levelExpiresAt:Date.now()+30*24*60*60*1000, unlockedLevels:newUnlocked});
    return res.json({msg:'LEVEL UP! You are now '+lvl.name+'! Expires in 30 days. Next level '+(target+1)+' unlocked! Ads: '+vipAdLimit(target)+'/day • Min R50 / $5 CASH ONLY', level:upd.level, points:0, coins:upd.coins});
  }
  if(b.action==='trial'){
    if((u.coins||0)<20) return res.json({msg:'Need 20 Coins for Trial. You have '+(u.coins||0)+'.'});
    await updateUser(u.id, {coins:u.coins-20, level:Math.max(u.level,2), vip_level:'STARTER', vip_until:new Date(Date.now()+24*60*60*1000).toISOString().slice(0,10), vipExpiresAt:new Date(Date.now()+24*60*60*1000).toISOString(), levelExpiresAt:Date.now()+24*60*60*1000});
    return res.json({msg:'VIP Trial 1 Day Activated! STARTER for 24h.'});
  }
  if(b.action==='topup_request'){
    const pkg=ALL_BUY_PACKAGES.find(function(p){ return p.id===b.packageId; }); if(!pkg) return res.json({msg:'Package not found'});
    await updateUser(u.id, {pendingTopup:{packageId:b.packageId, coins:(pkg.coins||0), price:pkg.price, proof:b.proof||'', date:new Date().toISOString(), label:pkg.label}});
    if(ADMIN_ID && bot){
      await bot.telegram.sendMessage(ADMIN_ID, 'TOPUP REQUEST - Check Capitec '+TOPUP_ACCOUNT+'\n\nUser: '+u.name+' (@'+u.username+') ID:'+u.id+'\nPackage: '+pkg.label+' - R'+pkg.price+'\nGive: '+giveLine(pkg.coins||0)+'\nProof: '+b.proof+'\nBank: Capitec '+TOPUP_ACCOUNT+'\n\nCheck your bank, then press Approve below.', { reply_markup: { inline_keyboard: [[{ text:'Approve', callback_data:'approve_topup_'+u.id+'_'+b.packageId }],[{ text:'Reject', callback_data:'reject_topup_'+u.id }]] } }).catch(function(){});
    }
    return res.json({msg:'Topup request sent! '+giveLine(pkg.coins||0)+'. Admin will check Capitec '+TOPUP_ACCOUNT+'.'});
  }
  if(b.action==='upgrade_request'){
    const target=Number(b.targetLevel)||2; const lvl=LEVELS[target]||LEVELS[2];
    const reqObj={id:vipRequests.length+1, user_id:parseInt(u.id)||u.id, userKey:String(u.id), username:u.username, first_name:u.first_name, plan:lvl.name+' (Level '+target+')', method:b.payMethod||b.method||'Capitec', proof:b.proof||'', status:'pending', created_at:new Date().toISOString()};
    vipRequests.push(reqObj); saveDb();
    if(ADMIN_ID && bot){
      await bot.telegram.sendMessage(ADMIN_ID, 'VIP UPGRADE REQUEST - MANUAL\n\nUser: '+u.name+' (@'+u.username+') ID:'+u.id+'\nWants: '+lvl.name+' (Level '+target+')\nMethod: '+(b.payMethod||b.method||'Capitec')+'\nProof: '+(b.proof||'')+'\nCoins Cost: '+lvl.coinsCost+' | Stars: '+lvl.starsCost+'\n\nCheck bank, then press Approve below.', { reply_markup: { inline_keyboard: [[{ text:'✅ Approve '+lvl.name, callback_data:'approve_vip_'+u.id+'_'+target }],[{ text:'❌ Decline', callback_data:'reject_vip_'+u.id }]] } }).catch(function(){});
    }
    return res.json({msg:'VIP Upgrade request sent! Admin will check payment and activate '+lvl.name+'.'});
  }
  res.json({msg:'OK'});
});
app.post('/api/vip-stars-invoice', async function(req,res){
  const b=req.body;
  let u=await getUserAsync(b.user_id, null);
  if(!u) return res.json({error:'user not found - send /start in bot first'});
  if(!BOT_TOKEN) return res.json({error:'Bot not connected'});
  try{
    let target = b.targetLevel || b.level;
    let planName = b.plan;
    if(target){ planName = LEVELS[Number(target)] && LEVELS[Number(target)].name; }
    else if(planName){ const found = Object.values(LEVELS).find(function(l){ return l.name.toLowerCase()===String(planName).toLowerCase(); }); if(found) target = Object.keys(LEVELS).find(function(k){ return LEVELS[k].name===found.name; }); }
    if(!target) target = (u.level||1)+1;
    target = Number(target); const lvl = LEVELS[target];
    if(!lvl) return res.json({error:'Invalid level'});
    const stars = Math.floor(Number(lvl.starsCost||250));
    const payload = 'vip_'+lvl.name+'_'+u.id+'_'+Date.now();
    const bodyToSend = { chat_id: parseInt(u.id) || u.user_id, title: 'Shaya Watch '+lvl.name, description: lvl.name+' - 30 Days - +5 Coins / 2 ads - '+vipAdLimit(target)+'/day - '+minLabelFor(u)+' Min CASH ONLY', payload: payload, provider_token:'', currency:'XTR', prices:[{label:lvl.name+' - 30 Days', amount:stars}], start_parameter:'vip_'+lvl.name };
    if(!parseInt(u.id)) return res.json({error:'Stars only in Telegram. Open @ShayaWatchAllBot, type /vip, then pay with Stars.'});
    const tgRes = await fetch('https://api.telegram.org/bot'+BOT_TOKEN+'/sendInvoice', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(bodyToSend)});
    const tgData = await tgRes.json();
    if(!tgData.ok) return res.json({error:'Could not send invoice. Press /start in @ShayaWatchAllBot first. '+ (tgData.description||'')});
    res.json({success:true, stars:stars, plan:lvl.name, level:target});
  }catch(e){ res.json({error:'Could not send invoice. '+e.message}); }
});
app.post('/api/buy-stars', async function(req,res){ return res.json({error:'Stars = VIP ONLY. Buy a VIP Level with Stars in the VIP section. Stars do NOT buy Coins.'}); });
app.post('/api/request-vip', async function(req,res){
  const b=req.body; let u=await getUserAsync(b.user_id, null);
  const reqObj={id:vipRequests.length+1, user_id:parseInt(u.id)||u.id, username:u.username, first_name:u.first_name, plan:b.plan, method:b.method||'Stars', proof:b.proof||'', status:'pending', created_at:new Date().toISOString()};
  vipRequests.push(reqObj); saveDb(); res.json({success:true, plan:b.plan});
});
app.post('/api/withdraw', async function(req,res){
  const b=req.body;
  const id=b.user_id || b.userId; let u=await getUserAsync(id, b.name);
  let cleanMethod=(b.method||'').trim();
  if(cleanMethod.toLowerCase().indexOf('airtime')!==-1 || cleanMethod.toLowerCase().indexOf('data')!==-1) return res.json({error:'Airtime and Data are REMOVED. Withdraw is Cash only via Capitec / Gram / Tron / USDT / Walt.'});
  if(cleanMethod.toLowerCase().indexOf('paypal')!==-1) return res.json({error:'PayPal is REMOVED. Use Capitec / Gram / Tron / USDT / Walt.'});
  if(cleanMethod==='USDT (TON) - Telegram Wallet' || cleanMethod==='Telegram Wallet') cleanMethod='Dollars (USDT) - Walt';
  if(cleanMethod==='Gram Wallet (TON)' || cleanMethod==='Gram Wallet') cleanMethod='Gram - Walt';
  if(cleanMethod==='usdt') cleanMethod='Dollars (USDT) - Walt';
  if(cleanMethod==='gem') cleanMethod='Gram - Walt';
  if(!cleanMethod) cleanMethod='Dollars (USDT) - Walt';
  const walletVal=(b.wallet||b.detail||'').trim();
  if(!walletVal) return res.json({error:'Enter your wallet / account'});
  const vv = verifyWalletCFW(cleanMethod, walletVal);
  if(!vv.valid) return res.json({error:vv.error});
  const lvl=getLevel(u);
  const minLabel = minLabelFor(u);
  const needAmount = u.region==='USA' ? 5 : 50;
  if((u.balance||0) < needAmount) return res.json({error:'Need '+minLabel+' Cash Balance. You have '+u.currency+(u.balance||0).toFixed(2)+' Cash + '+u.coins+' Coins. Convert Coins to Cash first! Min is '+minLabel+' - 20,000 Coins!'});
  const isCapitec = cleanMethod==='Capitec / Bank' || cleanMethod==='capitec' || cleanMethod.indexOf('Capitec')>=0;
  if(isCapitec){
    await updateUser(u.id, {balance: parseFloat((u.balance-needAmount).toFixed(2)), pendingWithdraw:{method:'Capitec', detail: walletVal, amountLabel: minLabel, amountCash:needAmount, need:0, date: new Date().toISOString()}});
    const wh2 = {id:withdrawals.length+1, user_id:parseInt(u.id)||u.id, userKey:String(u.id), username:u.username, first_name:u.first_name, method:'Capitec / Bank', wallet:walletVal, detail:walletVal, amountCash:needAmount, amountLabel:minLabel, coinsUsed:0, need:0, region:u.region, vip_level:getVipName(u), status:'pending', created_at:new Date().toISOString()};
    withdrawals.push(wh2); saveDb();
    if(ADMIN_ID && bot){
      await bot.telegram.sendMessage(ADMIN_ID, 'WITHDRAW REQUEST - CAPITEC - CASH\n\nUser: '+u.name+' (@'+u.username+') ID:'+u.id+'\nMethod: Capitec Bank\nDetail: '+walletVal+'\nAmount: '+minLabel+' Cash\nLevel: '+lvl.name+' | Balance Left: '+(u.balance-needAmount).toFixed(2)+'\n\nPay them, then press Paid below.', { reply_markup: { inline_keyboard: [[{ text:'Paid', callback_data:'approve_withdraw_'+u.id }],[{ text:'Reject', callback_data:'reject_withdraw_'+u.id }]] } }).catch(function(){});
    }
    return res.json({success:true, msg:'Withdraw request sent! '+minLabel+' via Capitec to '+walletVal+'.'});
  }
  const usdtAmount=u.region==='SA'?(u.balance/USDT_TO_ZAR):u.balance;
  const zarAmount=u.region==='SA'?u.balance:u.balance*USDT_TO_ZAR;
  const w={id:withdrawals.length+1, user_id:parseInt(u.id)||u.id, userKey:String(u.id), username:u.username, first_name:u.first_name, method:cleanMethod, wallet:walletVal, detail:walletVal, amountCash:parseFloat(u.balance.toFixed(2)), amountLabel:u.currency+u.balance.toFixed(2)+' = $'+usdtAmount.toFixed(2)+' USDT', usdtAmount:parseFloat(usdtAmount.toFixed(2)), zarAmount:parseFloat(zarAmount.toFixed(2)), region:u.region, vip_level:getVipName(u), status:'pending', created_at:new Date().toISOString()};
  withdrawals.push(w); saveDb();
  await updateUser(u.id, {balance:0, pendingWithdraw:{method:cleanMethod, detail:walletVal, amountLabel:u.currency+w.amountCash+' = $'+w.usdtAmount+' USDT', amountCash:w.amountCash, need:0, date:new Date().toISOString(), withdrawId:w.id}});
  if(bot && ADMIN_ID) bot.telegram.sendMessage(ADMIN_ID, 'NEW WITHDRAW - WALT - CASH\n\nUser: '+u.first_name+' (@'+u.username+') ID: '+u.id+'\nAmount: '+u.currency+w.amountCash+' = $'+w.usdtAmount+' USDT'+(u.region==='SA'?' = R'+w.zarAmount:'')+'\nMethod: '+w.method+'\nWallet: '+walletVal+'\n\nPay them, then press Paid.', { reply_markup: { inline_keyboard: [[{ text:'Paid', callback_data:'approve_withdraw_'+u.id }],[{ text:'Reject', callback_data:'reject_withdraw_'+u.id }]] } }).catch(function(){});
  res.json({success:true, usdtAmount:w.usdtAmount, zarAmount:w.zarAmount});
});
app.get('/api/withdraw-history', async function(req,res){
  const uid = String(req.query.user_id || req.query.userId || '');
  if(!uid) return res.json([]);
  const list = withdrawals.filter(function(w){ return String(w.user_id)===uid || String(w.user_id)===String(parseInt(uid)) || (w.userKey && String(w.userKey)===uid); }).slice().reverse();
  res.json(list.map(function(w){ const wc = w.region==='USA' ? '$' : 'R'; return { id: w.id, method: w.method, detail: w.wallet || w.detail || '', amountCash: w.amountCash || 0, amountLabel: w.amountLabel || (w.amountCash ? (wc+w.amountCash) : ''), coinsUsed: w.coinsUsed || 0, usdtAmount: w.usdtAmount || 0, status: w.status || 'pending', created_at: w.created_at || w.date || new Date().toISOString() }; }));
});
app.get('/api/tasks', async function(req,res){
  const userId = req.query.user_id || req.query.userId;
  let completed = []; let referrals = 0; let uRegion='SA';
  if(userId){ const u = await getUserAsync(userId, null); if(u){ completed = u.completedTasks || u.tasksDone || []; referrals = u.referrals || 0; uRegion = u.region || 'SA'; } }
  const out = tasksList.map(function(t){
    const done = completed.indexOf(t.id)!==-1 || completed.indexOf(String(t.id))!==-1;
    let canClaim = false; let progress = '';
    if(t.type==='invite_3'){ canClaim = !done && referrals>=3; progress = referrals+'/3 friends'; }
    else { canClaim = !done; progress = t.desc; }
    return { id:t.id, title:t.title, link:t.link, reward_cash:0, reward_coins:t.reward_coins, type:t.type, desc:t.desc, done:done, canClaim:canClaim, progress:progress, referrals:referrals };
  });
  res.json(out);
});
app.post('/api/complete-task', async function(req,res){
  const b=req.body;
  const id = b.user_id || b.userId; const tid = parseInt(b.taskId || b.task_id);
  let u = await getUserAsync(id, null);
  if(!u) return res.json({error:'user not found - send /start first'});
  const task = tasksList.find(function(t){ return t.id===tid; });
  if(!task) return res.json({error:'Task not found'});
  const completed = u.completedTasks || u.tasksDone || [];
  if(completed.indexOf(tid)!==-1 || completed.indexOf(String(tid))!==-1) return res.json({error:'Already claimed this task!'});
  if(task.type==='invite_3' && (u.referrals||0)<3) return res.json({error:'Need 3 friends. You have '+(u.referrals||0)+'/3.'});
  const updated = await updateUser(u.id, { coins: (u.coins||0) + task.reward_coins, completedTasks: completed.concat([tid]), tasksDone: (u.tasksDone||[]).concat([tid]), });
  res.json({success:true, msg:'Task Done! +'+task.reward_coins+' Coins!', balance: updated.balance, coins: updated.coins});
});
app.post('/api/task-click', async function(req,res){ res.json({success:true, msg:'Click tracked. Now Claim!'}); });
app.get('/api/leaderboard', async function(req,res){
  // ✅ TOP 10 — Name + Coins only
  const all=Array.from(users.values()).sort(function(a,b){ return (b.balance+(b.coins*0.0025))-(a.balance+(a.coins*0.0025)); }).slice(0,10).map(function(u){ return {user_id:u.user_id||u.id, name:(u.name || u.first_name || ('Player '+String(u.id).slice(-4))), coins:(u.coins||0)}; });
  res.json(all);
});
app.post('/api/offerwall-credit', async function(req,res){
  const b=req.body; let u=await getUserAsync(b.user_id, null);
  const raw=Math.floor(parseFloat(b.amount)||0); if(raw<=0) return res.json({error:'Invalid amount'});
  if(b.rewardId){
    const exists = offerwallRewards.find(function(r){ return r.rewardId===b.rewardId && String(r.user_id)===String(u.id); });
    if(exists) return res.json({success:true, duplicate:true, coinsAdded:0});
  }
  // ✅ 70/30: user gets 30% (was 50%)
  const coinsToAdd=Math.floor(raw*0.3);
  const updated=await updateUser(u.id, {coins:(u.coins||0)+coinsToAdd});
  offerwallRewards.push({user_id:u.id, amount:coinsToAdd, raw:raw, rewardId:b.rewardId||'', hash:b.hash||'', source:b.source||'giga-offerwall-9114', created_at:new Date().toISOString()}); saveDb();
  res.json({success:true, coinsAdded:coinsToAdd, user:formatUserForFrontend(updated)});
});
async function fetchYouTube(query, region, maxResults){
  maxResults = maxResults || 12;
  if(!YOUTUBE_API_KEY) return [];
  try{ const regionCode=region==='SA'?'ZA':'US'; const url='https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults='+maxResults+'&q='+encodeURIComponent(query)+'&regionCode='+regionCode+'&key='+YOUTUBE_API_KEY; const r=await fetch(url); const d=await r.json(); if(!d.items) return []; return d.items.map(function(it){ return {id:it.id.videoId, title:it.snippet.title, channel:it.snippet.channelTitle, thumb:it.snippet.thumbnails && it.snippet.thumbnails.medium && it.snippet.thumbnails.medium.url || '', views:'Trending', url:'https://www.youtube.com/watch?v='+it.id.videoId}; }); }catch(e){ return []; }
}
app.get('/api/videos/trending', async function(req,res){ res.json(await fetchYouTube(req.query.region==='SA'?'Amapiano trending South Africa 2026':'Trending USA Hip Hop 2026', req.query.region||'SA')); });
app.get('/api/videos/music', async function(req,res){ res.json(await fetchYouTube(req.query.region==='SA'?'Amapiano Kabza De Small DJ Maphorisa':'Hip Hop Music Videos 2026', req.query.region||'SA')); });
app.get('/api/videos/search', async function(req,res){ res.json(await fetchYouTube(req.query.q||'Amapiano', req.query.region||'SA')); });
app.get('/api/admin/pending', function(req,res){ res.json({withdrawals:withdrawals.filter(function(w){ return w.status==='pending'; }), vipRequests:vipRequests.filter(function(v){ return v.status==='pending'; })}); });
const GROUP_CHAT_ID = process.env.GROUP_CHAT_ID || '-1003867683507';
const DAILY_POSTS = [
  "🔥 GOOD MORNING SHAYA FAMILY!\n\n📺 Watch 2 Ads = +5 Coins\n🧠 Quiz = +2 Coins (after 10 ads)\n🏦 Topup Capitec 1893275807 = Buy Coins\n👑 VIP: +5 Coins / 2 ads • 20/day max • Min 20,000 Coins = R50 / $5\n💸 Withdraw: CASH ONLY • Convert Coins to Cash first • 1000 Coins = R2.50 / $0.25\n\n👉 Open @ShayaWatchAllBot → OPEN SHAYA WATCH BOT",
  "💰 WHO HAS WITHDRAWN TODAY?\n\nShow proof in group! Topup R29 today → Get 3480 Coins ONLY\n\nCapitec: 1893275807\nRef: Your Name\n\nInvite 3 friends = +50 Coins (after friend watches 10 ads)!\n👉 @ShayaWatchAllBot",
  "🏆 LEADERBOARD UPDATE!\n\nTop earners today get featured!\nWatch Ads 20/day max = Max Coins!\nNot VIP yet? Buy with Coins / Stars in app! VIP = Coins / Stars ONLY\n\n👉 Open @ShayaWatchAllBot",
  "⏰ EVENING REMINDER!\n\nDon't waste your ads today!\nClaim Daily Bonus + Quiz before midnight!\nTopup before you sleep — Admin approves in morning!\n\nCapitec: 1893275807\n👉 @ShayaWatchAllBot",
];
let dailyPostIndex = 0;
async function sendDailyPost(){
  if(!bot || !GROUP_CHAT_ID) return;
  try{
    const msg = DAILY_POSTS[dailyPostIndex % DAILY_POSTS.length];
    dailyPostIndex++;
    await bot.telegram.sendMessage(GROUP_CHAT_ID, msg);
    console.log('Daily post sent to group');
  }catch(e){ console.log('Daily post failed', e.message); }
}
setInterval(sendDailyPost, 6*60*60*1000);
setTimeout(sendDailyPost, 60*1000);
if(bot){
  bot.start(async function(ctx){
    const user_id=ctx.from.id; const payload=ctx.startPayload||''; let referred_by=null;
    if(payload.indexOf('ref_')===0) referred_by=payload.replace('ref_','');
    else if(payload && (/^\d+$/.test(payload) || payload.indexOf('web_')===0)) referred_by=payload;
    let u=await getUser(user_id); if(!u) u=await createUser(user_id, {username:ctx.from.username||'', first_name:ctx.from.first_name||'', referred_by:referred_by?String(referred_by):null});
    const rate=await refreshRate();
    const rateTxt = u.region==='USA' ? '1 USDT = $1.00' : '1 USDT = R'+rate.toFixed(2);
    await ctx.replyWithMarkdown('Welcome to *SHAYA WATCH BOT* '+u.first_name+'!\n\nEARN COINS\nWatch 2 Ads = +5 Coins\nQuiz = +2 Coins (Unlock after 10 ads)\nTopup Capitec '+TOPUP_ACCOUNT+' = Buy Coins\nOfferwall (Giga 9114) = Coins (30%)\nInvite = +50 Coins (after friend watches 10 ads)\nTasks = Coins\n\nCoins = Convert to Cash OR Buy VIP\nVIP = Coins / Stars ONLY\n\nConvert: 1000 Coins = R2.50 / $0.25\nWithdraw: Min 20,000 Coins = R50 / $5 CASH ONLY\n'+rateTxt+' LIVE\n\nTap below', {reply_markup:{inline_keyboard:[[{text:'OPEN SHAYA WATCH BOT', web_app:{url:WEBAPP_URL}}],[{text:'Join Shaya Earn Network', url:GROUP_URL}]]}});
  });
  bot.command('getgroupid', async function(ctx){
    const chatId = ctx.chat && ctx.chat.id;
    const chatType = ctx.chat && ctx.chat.type;
    await ctx.reply('Group Chat ID:\n'+chatId+'\nType: '+chatType+'\n\nCopy this number into Render -> GROUP_CHAT_ID\nExample: GROUP_CHAT_ID = '+chatId);
  });
  bot.command('postnow', async function(ctx){
    if(ctx.from.id!==ADMIN_ID) return ctx.reply('Admin only');
    await sendDailyPost();
    await ctx.reply('Posted to group! Group ID: '+(GROUP_CHAT_ID || 'NOT SET - Add GROUP_CHAT_ID in Render'));
  });
  bot.command('balance', async function(ctx){ let u=await getUser(ctx.from.id); if(!u) return ctx.reply('Send /start first'); const f=formatUserForFrontend(u); ctx.reply('Coins: '+f.coins+'\nCash Balance: '+f.currency+f.balance.toFixed(2)+'\nAds Today: '+f.dailyAds+'/'+f.dailyLimit+' (Level '+(u.level||1)+')\nVIP: '+f.vip_level+' ('+u.level+'/20)\nMin: R50 / $5 CASH ONLY (20,000 Coins) | Convert: 1000 Coins = R2.50 / $0.25 | Per ad: +5 Coins / 2 ads'); });
  bot.command('tasks', async function(ctx){
    let u=await getUserAsync(ctx.from.id, ctx.from.first_name);
    const completed = u.completedTasks||[]; let txt = 'TASKS - COINS ONLY\n\n';
    tasksList.forEach(function(t){ const done = completed.indexOf(t.id)!==-1; txt += (done?'Done ':'')+t.title+' - +'+t.reward_coins+' Coins '+(done?'(Done)':'')+'\n'; if(t.id===2) txt += '   Progress: '+(u.referrals||0)+'/3 friends\n'; });
    txt += '\nOpen App to Claim!';
    await ctx.reply(txt, {reply_markup:{inline_keyboard:[[{text:'OPEN APP - CLAIM TASKS', web_app:{url:WEBAPP_URL}}]]}});
  });
  bot.command('vip', async function(ctx){
    let u=await getUserAsync(ctx.from.id, ctx.from.first_name);
    const next=Math.min(20,(u.level||1)+1); const lvl=LEVELS[next];
    await ctx.reply('Your Level: '+getVipName(u)+' ('+u.level+'/20)\nCoins: '+u.coins+'\nAds: '+vipAdLimit(u.level||1)+'/day • Min: R50 / $5 CASH ONLY\nNext: Level '+next+' '+lvl.name+'\nCost: '+lvl.coinsCost+' Coins OR '+lvl.starsCost+' Stars\nNext Ads: '+vipAdLimit(next)+'/day • Min R50 / $5 CASH', {reply_markup:{inline_keyboard:[[{text:'Buy '+lvl.name+' - '+lvl.starsCost+' Stars', callback_data:'buy_stars_'+next}],[{text:'OPEN SHAYA WATCH BOT', web_app:{url:WEBAPP_URL}}]]}});
  });
  bot.command('vipall', async function(ctx){
    let u=await getUserAsync(ctx.from.id, ctx.from.first_name);
    let txt='ALL 20 VIP\nYour Unlocked: '+(u.unlockedLevels||[1]).join(', ')+'\nPer ad (all levels): +5 Coins / 2 ads\n\n';
    for(let i=1;i<=20;i++){ txt+=i+'. '+LEVELS[i].name+' - '+LEVELS[i].coinsCost+' Coins / '+LEVELS[i].starsCost+' Stars - +5 Coins / 2 ads - '+vipAdLimit(i)+'/day - Min R50 / $5 CASH\n'; }
    await ctx.reply(txt);
  });
  bot.command('approve', async function(ctx){
    if(ctx.from.id!==ADMIN_ID) return ctx.reply('Admin only');
    const text=ctx.message.text.trim(); const parts=text.split(/\s+/); const targetId=parts[1]; let pkgId=parts[2];
    if(!targetId || !pkgId) return ctx.reply('Usage: /approve <ID> <package>\nExample:\n/approve web_ja1p2bcvr9 p699\n/approve 1159481047 p29');
    if(pkgId==='R29'||pkgId==='29') pkgId='p29'; if(pkgId==='R79'||pkgId==='79') pkgId='p79'; if(pkgId==='R179'||pkgId==='179') pkgId='p179'; if(pkgId==='R349'||pkgId==='349') pkgId='p349'; if(pkgId==='R699'||pkgId==='699') pkgId='p699';
    let target=findUserByAnyId(targetId);
    const pkg=ALL_BUY_PACKAGES.find(function(p){ return p.id===pkgId; }); if(!target||!pkg) return ctx.reply('User or package not found\nTried ID: '+targetId+'\nTried Package: '+pkgId);
    const giveCoins = (target.pendingTopup && target.pendingTopup.coins) || pkg.coins || 0;
    await updateUser(target.id, {coins:target.coins+giveCoins, pendingTopup:null});
    ctx.reply('Approved! '+giveText(giveCoins)+' to '+target.name+' (ID: '+target.id+')');
    try{ const chatId=parseInt(target.id)||target.user_id; if(chatId) await ctx.telegram.sendMessage(chatId, 'TOPUP APPROVED! '+giveText(giveCoins)+'!'); }catch(e){ console.log('Web user - approved in DB, no Telegram DM'); }
  });
  bot.command('pending', async function(ctx){
    if(ctx.from.id!==ADMIN_ID) return ctx.reply('Admin only');
    let pendingList=[];
    for(let kv of users){ const u=kv[1]; if(u.pendingTopup) pendingList.push({id:u.id, name:u.name||u.first_name||'friend', username:u.username||'', pending:u.pendingTopup}); }
    if(pendingList.length===0) return ctx.reply('No pending topups. All clear!');
    let txt='PENDING TOPUPS ('+pendingList.length+')\n\n'; pendingList.forEach(function(p,i){ txt+=(i+1)+'. '+p.name+' (@'+p.username+') ID:'+p.id+'\n   Package: '+p.pending.packageId+' - R'+p.pending.price+' = '+giveLine(p.pending.coins||0)+'\n   Proof: '+p.pending.proof+'\n\n'; }); txt+='\nPress Approve on the request message, or type:\n/approveall';
    await ctx.reply(txt);
  });
  bot.command('approveall', async function(ctx){
    if(ctx.from.id!==ADMIN_ID) return ctx.reply('Admin only');
    let pendingList=[];
    for(let kv of users){ const u=kv[1]; if(u.pendingTopup) pendingList.push(u); }
    if(pendingList.length===0) return ctx.reply('No pending topups to approve.');
    await ctx.reply('Approving '+pendingList.length+' topups...');
    let approved=0, failed=[], report='APPROVEALL DONE\n\n';
    for(let u of pendingList){
      try{
        const pkgInfo=u.pendingTopup; if(!pkgInfo) continue;
        const pkg=ALL_BUY_PACKAGES.find(function(p){ return p.id===pkgInfo.packageId; }); if(!pkg){ failed.push(u.name+' ('+u.id+') - package '+pkgInfo.packageId+' not found'); continue; }
        const giveCoins = pkgInfo.coins || pkg.coins || 0;
        await updateUser(u.id, {coins:(u.coins||0)+giveCoins, pendingTopup:null});
        report+='OK '+u.name+' (@'+u.username+') ID:'+u.id+' - '+giveText(giveCoins)+' (R'+pkg.price+')\n'; approved++;
        try{ const chatId=parseInt(u.id)||u.user_id; if(chatId) await ctx.telegram.sendMessage(chatId, 'TOPUP APPROVED! '+giveText(giveCoins)+'!'); }catch(e){}
      }catch(e){ failed.push(u.name+' ('+u.id+') - '+e.message); }
    }
    if(failed.length>0) report+='\nFAILED ('+failed.length+'):\n'+failed.join('\n');
    report+='\n\nTotal Approved: '+approved+'/'+pendingList.length;
    await ctx.reply(report);
  });
  bot.command('reject', async function(ctx){
    if(ctx.from.id!==ADMIN_ID) return ctx.reply('Admin only');
    const parts=ctx.message.text.trim().split(/\s+/); const targetId=parts[1]; if(!targetId) return ctx.reply('Usage: /reject <ID>');
    let target=findUserByAnyId(targetId); if(!target||!target.pendingTopup) return ctx.reply('No pending topup for this user.');
    await updateUser(target.id, {pendingTopup:null}); await ctx.reply('Rejected topup for '+target.name+' ('+target.id+')');
    try{ const chatId=parseInt(target.id)||target.user_id; if(chatId) await ctx.telegram.sendMessage(chatId, 'Your topup request was rejected. No payment found for Capitec '+TOPUP_ACCOUNT+'.'); }catch(e){}
  });
  bot.command('approvevip', async function(ctx){
    if(ctx.from.id!==ADMIN_ID) return ctx.reply('Admin only');
    const parts=ctx.message.text.trim().split(/\s+/); const targetId=parts[1]; const levelNum=parseInt(parts[2])||2;
    if(!targetId) return ctx.reply('Usage: /approvevip <ID> <level>\nExample:\n/approvevip 1159481047 2\n/approvevip watch_xxx 2\n\nTip: just tap ✅ Approve on the VIP request message - no typing needed.');
    let u=findUserByAnyId(targetId); if(!u) return ctx.reply('User not found for ID: '+targetId+'\n\nUser must open the Web App at least once so they are saved in db.json. Ask them to open @ShayaWatchAllBot → OPEN SHAYA WATCH BOT, then try again.');
    const lvl=LEVELS[levelNum]; const until=new Date(Date.now()+30*24*60*60*1000).toISOString().slice(0,10);
    const newUnlocked=[]; const allU=(u.unlockedLevels||[1]).concat([levelNum, levelNum<20?levelNum+1:levelNum]); allU.forEach(function(x){ if(newUnlocked.indexOf(x)===-1) newUnlocked.push(x); });
    await updateUser(u.id, {level:levelNum, vip_level:lvl.name.toUpperCase(), vip_until:until, vipExpiresAt:new Date(Date.now()+30*24*60*60*1000).toISOString(), levelExpiresAt:Date.now()+30*24*60*60*1000, unlockedLevels:newUnlocked});
    const req = vipRequests.slice().reverse().find(function(r){ return String(r.user_id)===String(u.user_id) || String(r.user_id)===String(u.id) || String(r.userKey)===String(u.id); }); if(req) req.status='approved'; saveDb();
    ctx.reply('Approved '+lvl.name+' for '+u.name+' ('+targetId+' / stored as '+u.id+') until '+until+' - Ads '+vipAdLimit(levelNum)+'/day - Min R50 / $5 CASH');
    try{ await ctx.telegram.sendMessage(parseInt(u.id)||u.id, 'Your '+lvl.name+' is ACTIVE until '+until+'! Ads '+vipAdLimit(levelNum)+'/day - Min R50 / $5 CASH'); }catch(e){ console.log('Web user - VIP approved in DB, no Telegram DM'); }
  });
  bot.command('paywithdraw', async function(ctx){
    if(ctx.from.id!==ADMIN_ID) return ctx.reply('Admin only');
    const id=parseInt(ctx.message.text.split(' ')[1]); const w=withdrawals.find(function(x){ return x.id===id; }); if(!w) return ctx.reply('Withdraw not found');
    w.status='paid'; saveDb(); ctx.reply('Marked withdraw #'+id+' as PAID');
    try{ await ctx.telegram.sendMessage(w.user_id, 'Your withdraw of $'+w.usdtAmount+' USDT has been PAID!'); }catch(e){}
  });
  bot.command('stats', async function(ctx){ if(ctx.from.id!==ADMIN_ID) return; ctx.reply('STATS\nUsers: '+users.size+'\nWithdraws Paid: '+withdrawals.filter(function(w){ return w.status==='paid'; }).length+'\nPending: '+withdrawals.filter(function(w){ return w.status==='pending'; }).length+'\nRate: 1 USDT = R'+USDT_TO_ZAR.toFixed(2)+' / $1.00\nGroup Post: '+(GROUP_CHAT_ID ? 'ON - '+GROUP_CHAT_ID : 'OFF - Add GROUP_CHAT_ID in Render')); });
  bot.on('new_chat_members', async function(ctx){
    try{
      const members = ctx.message.new_chat_members || [];
      for(let m of members){
        if(m.is_bot) continue;
        const name = m.first_name || 'friend';
        await ctx.reply('Welcome '+name+' to Shaya Earn Network!\n\nWatch 2 Ads = +5 Coins\nTopup Capitec 1893275807 = Buy Coins\nWithdraw: CASH ONLY - Convert Coins to Cash first - Min 20,000 Coins = R50 / $5\n\nOpen @ShayaWatchAllBot - OPEN SHAYA WATCH BOT\n\nIntroduce yourself - Where are you from?');
      }
    }catch(e){ console.log('Welcome failed', e.message); }
  });
  bot.on('pre_checkout_query', async function(ctx){ try{ await ctx.answerPreCheckoutQuery(true); }catch(e){} });
  bot.on('successful_payment', async function(ctx){
    const pay=ctx.message.successful_payment; const payload=pay.invoice_payload||'';
    if(payload.indexOf('buy_coins_')===0){
      await ctx.reply('Stars = VIP ONLY. Stars do NOT buy Coins. Buy a VIP Level with Stars instead.');
      return;
    }
    let target=null;
    const m=payload.match(/vip_(.+)_(\d+)_/); if(m){ const name=m[1]; const found=Object.entries(LEVELS).find(function(kv){ return kv[1].name===name; }); if(found) target=parseInt(found[0]); }
    if(!target){ const parts=payload.split('_'); target=parseInt(parts[1])||2; }
    const lvl=LEVELS[target]||LEVELS[2];
    const user_id=ctx.from.id; const starsPaid=pay.total_amount;
    const until=new Date(Date.now()+30*24*60*60*1000).toISOString().slice(0,10);
    let u=await getUser(user_id); if(!u) u=await createUser(user_id, {username:ctx.from.username||'', first_name:ctx.from.first_name||''});
    const newUnlocked=[]; const allU2=(u.unlockedLevels||[1]).concat([target, target<20?target+1:target]); allU2.forEach(function(x){ if(newUnlocked.indexOf(x)===-1) newUnlocked.push(x); });
    await updateUser(u.id, {level:target, vip_level:lvl.name.toUpperCase(), vip_until:until, vipExpiresAt:new Date(Date.now()+30*24*60*60*1000).toISOString(), levelExpiresAt:Date.now()+30*24*60*60*1000, unlockedLevels:newUnlocked});
    await ctx.reply('VIP ACTIVATED!\n\nPlan: '+lvl.name+' (Level '+target+'/20)\nPaid: '+starsPaid+' Stars\nUntil: '+until+'\nAds: '+vipAdLimit(target)+'/day • Min R50 / $5 CASH', {reply_markup:{inline_keyboard:[[{text:'OPEN SHAYA WATCH BOT', web_app:{url:WEBAPP_URL}}]]}});
    if(ADMIN_ID){ try{ await ctx.telegram.sendMessage(ADMIN_ID, 'STARS RECEIVED!\nUser: '+ctx.from.first_name+' (@'+ctx.from.username+') ID: '+user_id+'\nPlan: '+lvl.name+'\nStars: '+starsPaid); }catch(e){} }
  });
  bot.on('callback_query', async function(ctx){
    const data=ctx.callbackQuery && ctx.callbackQuery.data || '';
    const fromId=ctx.from && ctx.from.id;
    if(data.indexOf('approve_topup_')===0 || data.indexOf('reject_topup_')===0 || data.indexOf('approve_withdraw_')===0 || data.indexOf('reject_withdraw_')===0 || data.indexOf('approve_vip_')===0 || data.indexOf('reject_vip_')===0){
      if(fromId!==ADMIN_ID){ try{ await ctx.answerCbQuery('Admin only'); }catch(e){} return; }
    }
    if(data.indexOf('approve_vip_')===0){
      const parsed = parseVipCallback(data, 'approve_vip_');
      const target = findUserByAnyId(parsed.userId);
      if(!target){ try{ await ctx.answerCbQuery('User not found: '+parsed.userId); }catch(e){} return; }
      const lvl = LEVELS[parsed.level] || LEVELS[2];
      const until = new Date(Date.now()+30*24*60*60*1000).toISOString().slice(0,10);
      const newUnlocked=[]; const allU=(target.unlockedLevels||[1]).concat([parsed.level, parsed.level<20?parsed.level+1:parsed.level]); allU.forEach(function(x){ if(newUnlocked.indexOf(x)===-1) newUnlocked.push(x); });
      await updateUser(target.id, {level:parsed.level, vip_level:lvl.name.toUpperCase(), vip_until:until, vipExpiresAt:new Date(Date.now()+30*24*60*60*1000).toISOString(), levelExpiresAt:Date.now()+30*24*60*60*1000, unlockedLevels:newUnlocked});
      const req = vipRequests.slice().reverse().find(function(r){ return String(r.user_id)===String(target.user_id) || String(r.user_id)===String(target.id) || String(r.userKey)===String(target.id); }); if(req) req.status='approved'; saveDb();
      try{ await ctx.answerCbQuery('Approved '+lvl.name+'!'); }catch(e){}
      try{ await ctx.editMessageText('APPROVED - VIP\n\n'+target.name+' ID:'+target.id+'\n'+lvl.name+' (Level '+parsed.level+') until '+until); }catch(e){}
      try{ const chatId=parseInt(target.id)||target.user_id; if(chatId) await ctx.telegram.sendMessage(chatId, 'Your '+lvl.name+' is ACTIVE until '+until+'!'); }catch(e){ console.log('Web user - VIP approved in DB only'); }
      return;
    }
    if(data.indexOf('reject_vip_')===0){
      const userId = data.replace('reject_vip_','');
      const target = findUserByAnyId(userId);
      const req = vipRequests.slice().reverse().find(function(r){ return String(r.user_id)===String(userId) || String(r.userKey)===String(userId); }); if(req) req.status='rejected'; saveDb();
      try{ await ctx.answerCbQuery('Declined'); }catch(e){}
      try{ await ctx.editMessageText('DECLINED - VIP\n\n'+(target && target.name || '')+' ID:'+userId+'\nReason: No payment found in Capitec '+TOPUP_ACCOUNT); }catch(e){}
      try{ const chatId=parseInt(userId); if(chatId) await ctx.telegram.sendMessage(chatId, 'Your VIP request was declined. No payment found in Capitec '+TOPUP_ACCOUNT+'.'); }catch(e){}
      return;
    }
    if(data.indexOf('approve_topup_')===0){
      const parsed = parseTopupCallback(data, 'approve_topup_');
      const userId = parsed.userId; const packageId = parsed.packageId;
      const target=findUserByAnyId(userId); const pkg=ALL_BUY_PACKAGES.find(function(p){ return p.id===packageId; });
      if(!target||!pkg){ try{ await ctx.answerCbQuery('User or package not found: '+userId+' / '+packageId); }catch(e){} return; }
      const giveCoins = (target.pendingTopup && target.pendingTopup.coins) || pkg.coins || 0;
      await updateUser(target.id, {coins:(target.coins||0)+giveCoins, pendingTopup:null});
      try{ await ctx.answerCbQuery('Approved!'); }catch(e){}
      try{ await ctx.editMessageText('APPROVED - TOPUP\n\n'+target.name+' ID:'+target.id+'\n'+pkg.label+'\n'+giveText(giveCoins)+'\n\nPaid via Capitec '+TOPUP_ACCOUNT); }catch(e){}
      try{ const chatId=parseInt(target.id)||target.user_id; if(chatId) await ctx.telegram.sendMessage(chatId, 'TOPUP APPROVED!\n\n'+giveText(giveCoins)+'!'); }catch(e){ console.log('Web user - approved in DB only'); }
      return;
    }
    if(data.indexOf('reject_topup_')===0){
      const userId = data.replace('reject_topup_','');
      const target=findUserByAnyId(userId);
      if(target) await updateUser(target.id, {pendingTopup:null});
      try{ await ctx.answerCbQuery('Rejected'); }catch(e){}
      try{ await ctx.editMessageText('REJECTED - TOPUP\n\n'+(target && target.name || '')+' ID:'+userId+'\nReason: No payment found in Capitec '+TOPUP_ACCOUNT); }catch(e){}
      try{ const chatId=parseInt(userId); if(chatId) await ctx.telegram.sendMessage(chatId, 'Your topup was rejected. No payment found in Capitec '+TOPUP_ACCOUNT+'.'); }catch(e){}
      return;
    }
    if(data.indexOf('approve_withdraw_')===0){
      const userId = data.replace('approve_withdraw_','');
      for(let i=withdrawals.length-1;i>=0;i--){ if(String(withdrawals[i].user_id)===String(userId) || String(withdrawals[i].userKey)===String(userId)){ if(withdrawals[i].status==='pending'){ withdrawals[i].status='paid'; break; } } }
      saveDb();
      try{ await ctx.answerCbQuery('Marked as Paid'); }catch(e){}
      try{ await ctx.editMessageText((ctx.callbackQuery.message && ctx.callbackQuery.message.text || 'Withdraw') + '\n\nPAID - Admin confirmed'); }catch(e){}
      const target=findUserByAnyId(userId); if(target) await updateUser(target.id, {pendingWithdraw:null});
      try{ const chatId=parseInt(userId); if(chatId) await ctx.telegram.sendMessage(chatId, 'Your withdraw has been PAID!'); }catch(e){}
      return;
    }
    if(data.indexOf('reject_withdraw_')===0){
      const userId = data.replace('reject_withdraw_','');
      for(let i=withdrawals.length-1;i>=0;i--){ if(String(withdrawals[i].user_id)===String(userId) || String(withdrawals[i].userKey)===String(userId)){ if(withdrawals[i].status==='pending'){ withdrawals[i].status='rejected'; break; } } }
      saveDb();
      const target=findUserByAnyId(userId);
      if(target && target.pendingWithdraw){
        const refundCash = target.pendingWithdraw.amountCash || 0;
        if(refundCash>0) await updateUser(target.id, {balance: parseFloat(((target.balance||0)+refundCash).toFixed(2)), pendingWithdraw:null});
        else await updateUser(target.id, {pendingWithdraw:null});
      }
      try{ await ctx.answerCbQuery('Rejected & Cash Refunded'); }catch(e){}
      try{ await ctx.editMessageText('REJECTED - WITHDRAW\n\n'+(target && target.name || '')+' ID:'+userId+'\nCash refunded.'); }catch(e){}
      try{ const chatId=parseInt(userId); if(chatId) await ctx.telegram.sendMessage(chatId, 'Your withdraw was rejected. Cash refunded.'); }catch(e){}
      return;
    }
    if(data.indexOf('buy_stars_')===0){
      const target=parseInt(data.split('_')[2]); const lvl=LEVELS[target];
      try{ await ctx.answerCbQuery(); }catch(e){}
      try{ const _u = await getUser(ctx.from.id); await ctx.telegram.sendInvoice(ctx.from.id, 'Shaya Watch '+lvl.name, lvl.name+' - 30 Days - +5 Coins / 2 ads - '+vipAdLimit(target)+'/day - Min R50 / $5 CASH', 'vip_'+lvl.name+'_'+ctx.from.id+'_'+Date.now(), '', 'XTR', [{label:lvl.name+' - 30 Days', amount:lvl.starsCost}]); }catch(e){ await ctx.reply('Stars failed: '+e.message); }
      return;
    }
  });
  bot.launch().then(function(){ console.log('Bot launched @ShayaWatchAllBot - v6 profitable'); }).catch(function(e){ console.log('Bot launch failed', e.message); });
  process.once('SIGINT', function(){ bot.stop('SIGINT'); }); process.once('SIGTERM', function(){ bot.stop('SIGTERM'); });
} else console.log('BOT_TOKEN not set - bot disabled, API still works');
app.listen(PORT, function(){ console.log('Shaya Watch Bot v6 running on '+PORT); console.log('WebApp: '+WEBAPP_URL); });
