import React from 'react'
import {createRoot} from 'react-dom/client'
import {configureStore} from '@reduxjs/toolkit'
import {Provider} from 'react-redux'
import {MemoryRouter} from 'react-router'
import './src/index.css'
import './src/App.css'
import './src/pages/user/settings.css'
import './src/layouts/admin/AdminLayout.css'
import api from './src/api'
import AppearanceTestingProvider,{useAppearanceTesting} from './src/features/theme/AppearanceTestingContext'
import {ThemeProvider,useTheme,useThemeVariables} from './src/features/theme/ThemeContext'
import {DecorationProvider,useDecoration} from './src/features/decorations/DecorationProvider'
import {BirthdayProvider} from './src/features/birthday/BirthdayProvider'
import UpgradeProvider from './src/features/billing/UpgradeProvider'
import CardTransparencyControl from './src/features/decorations/CardTransparencyControl'
import DropdownMenu from './src/components/ui/DropdownMenu'
import DecorationSettings from './src/features/decorations/DecorationSettings'
import System from './src/pages/admin/System'
const color={primary:'#92bbca',background:'#182e37',surface:'#264554',text:'#eef5f7',accent:'#addcee'}
const theme={id:9,name:'Paid sample',dark_colors:{...color,primary:'#f7b4c8'},light_colors:color,unlocked:true,tier:'individual'}
const user={id:778,name:'Preview member',role:'user',email_verified_at:'2026-12-01',appearance_testing_available:true,is_premium:false,appearance:{mode:'dark',theme:{id:1,dark_colors:color,light_colors:color}}}
const store=configureStore({reducer:{auth:(s={user})=>s}})
const item={id:10,name:'Paid water',motif:'water',frame:'orbit',primary_color:'#48afc0',secondary_color:'#b9e8ed',access_tier:'individual',unlocked:true,available_now:true,price_minor:175,currency:'USD'}
const state={presets:[],custom:[],premium:false,mode:'off',motion:'subtle',active:null,birthday_mode:false,workspace_edges:true,profile_enabled:true,card_transparency_allowed:false,card_opacity:100,sprout_style:{hat:'none'},sprout_catalog:{},falling_style:'burst'}
let writes=0
api.defaults.adapter=async cfg=>{
 let data
 if(cfg.method!=='get'){writes++;throw Error('Fixture blocked write')}
 if(cfg.url.includes('/appearance-testing'))data={themes:[theme],decorations:[item],sprout_catalog:{hat:{party:{unlocked:true,tier:'individual'}}}}
 else if(cfg.url.includes('/themes'))data={themes:[user.appearance.theme],theme_id:1,theme_mode:'dark'}
 else if(cfg.url.includes('/decorations'))data=state
 else if(cfg.url.includes('/birthday'))data={birthday:null,is_birthday:false,mode:false,show_greeting:false,needs_onboarding:false}
 else if(cfg.url.includes('/billing/plans'))data={plans:[],checkout_ready:true}
 else if(cfg.url.includes('/api/admin/system'))data={mail:{delivery_configured:true,driver:'smtp'},queue:{driver:'database'},media:{configured:true,watchdog_recent:true,participant_limit:6},ai:{configured:true,default_daily_limit:5},billing:{configured:true}}
 else throw Error('Fixture only')
 return {data,status:200,statusText:'OK',headers:{},config:cfg}
}
function Workspace(){const t=useAppearanceTesting(),{activeTheme,saveThemePreference}=useTheme(),d=useDecoration(),vars=useThemeVariables();return <main className="chunked-user-shell" style={{...vars,minHeight:'100vh',padding:20,background:vars['--theme-background'],color:vars['--theme-text']}}><DropdownMenu label="Account menu" portal quickActions={[{id:'appearance-testing',label:t.enabled?'Disable appearance testing':'Enable appearance testing',icon:'flask',checked:t.enabled,disabled:t.busy,onSelect:t.toggle}]} items={[]} trigger="Account"/><h1>Preview state: {t.enabled?'On':'Off'}</h1><p>Theme ID: {activeTheme?.id} | Decoration ID: {d.active?.id??'None'} | Hat: {d.state?.sprout_style?.hat} | Writes: {writes}</p><CardTransparencyControl/>{t.enabled&&<><button onClick={()=>saveThemePreference({theme_id:9})}>Apply paid theme</button><button onClick={()=>d.setPreference({mode:'manual',selected_id:10,sprout_style:{hat:'party'}})}>Apply paid decoration and hat</button></>}<DecorationSettings showProfileCard={false}/></main>}
createRoot(document.getElementById('root')).render(<MemoryRouter><Provider store={store}>{location.search.includes('admin')?<main className="chunked-admin" style={{padding:20,background:'var(--admin-canvas)',color:'var(--admin-text)'}}><System/></main>:<AppearanceTestingProvider user={user}><ThemeProvider user={user}><BirthdayProvider user={user}><DecorationProvider user={user}><UpgradeProvider><Workspace/></UpgradeProvider></DecorationProvider></BirthdayProvider></ThemeProvider></AppearanceTestingProvider>}</Provider></MemoryRouter>)
