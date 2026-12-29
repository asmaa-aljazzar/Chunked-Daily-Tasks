import React from 'react'
import {createRoot} from 'react-dom/client'
import {configureStore} from '@reduxjs/toolkit'
import {Provider} from 'react-redux'
import {MemoryRouter} from 'react-router'
import './src/index.css'
import './src/App.css'
import './src/pages/user/settings.css'
import api from './src/api'
import {BirthdayProvider} from './src/features/birthday/BirthdayProvider'
import {ThemeProvider} from './src/features/theme/ThemeContext'
import {DecorationProvider} from './src/features/decorations/DecorationProvider'
import DecorationSettings from './src/features/decorations/DecorationSettings'
const user={id:777,name:'Preview Member',role:'user',email_verified_at:'2026-12-01',is_premium:false,appearance:{mode:'dark',theme:{dark_colors:{primary:'#addcee',background:'#233b44',surface:'#2a4652',text:'#e9f4f8',accent:'#8ed4df'}}}}
const store=configureStore({reducer:{auth:(state={user})=>state}})
const items=[
{id:1,name:'Winter hush',motif:'snow',frame:'glow',primary_color:'#a8c7d8',secondary_color:'#e6f4fa',season:'winter',access_tier:'free',unlocked:true},
{id:6,name:'Starry night',motif:'stars',frame:'orbit',primary_color:'#8eadd8',secondary_color:'#f6d98b',season:null,access_tier:'free',unlocked:true},
{id:9,name:'Firelight',motif:'fire',frame:'glow',primary_color:'#b66a35',secondary_color:'#ffd3a2',season:null,access_tier:'premium',unlocked:false},
{id:10,name:'Flowing water',motif:'water',frame:'orbit',primary_color:'#48afc0',secondary_color:'#b9e8ed',season:null,access_tier:'individual',unlocked:false,price_minor:175,currency:'USD'}
].map(x=>({...x,owned:false,available_now:true}))
let state={presets:items,custom:[],premium:false,mode:'auto',motion:'subtle',active:items[0],birthday_mode:false,workspace_edges:true,profile_enabled:true,cosmetic_checkout_ready:true,falling_style:'burst'}
api.defaults.adapter=async cfg=>{
 let data;if(cfg.url.includes('/birthday'))data={birthday:null,is_birthday:false,mode:false,show_greeting:false,needs_onboarding:false}
 else if(cfg.url.includes('/billing/cosmetics/checkout')){const {item_key}=JSON.parse(cfg.data);const i=items.find(x=>'decoration:'+x.id===item_key);if(!i||i.access_tier!=='individual')throw Error('Invalid fixture item');i.owned=true;i.unlocked=true;document.body.dataset.mockPurchase=item_key;data={status:'paid'}}
 else if(cfg.url.includes('/decorations')){if(cfg.method==='patch'){const p=JSON.parse(cfg.data);state={...state,...p,active:items.find(x=>x.id===p.selected_id)??state.active};document.body.dataset.applied=String(state.active.id)}data={...state,presets:[...items]}}
 else throw Error('Fixture only')
 return {data,status:200,statusText:'OK',headers:{},config:cfg}
}
const theme={'--primary':'#addcee','--theme-background':'#233b44','--theme-surface':'#2a4652','--theme-text':'#e9f4f8','--theme-on-primary':'#172a32','--theme-accent':'#8ed4df','--theme-scheme':'dark'}
Object.entries(theme).forEach(([k,v])=>document.documentElement.style.setProperty(k,v))
createRoot(document.getElementById('root')).render(<MemoryRouter><Provider store={store}><ThemeProvider user={user}><BirthdayProvider user={user}><DecorationProvider user={user}><main className="chunked-user-shell" style={{...theme,minHeight:'100vh',padding:'20px',maxWidth:'1200px',margin:'auto'}}><DecorationSettings showProfileCard={false}/></main></DecorationProvider></BirthdayProvider></ThemeProvider></Provider></MemoryRouter>)
