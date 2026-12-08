import React from 'react';
import logo from '../../../assets/curation-price/goodoc-logo.svg';
import { MdSettings,MdLocalHospital,MdLocalPharmacy,MdPerson,MdAccountCircle,MdInfo,MdRateReview } from 'react-icons/md';
const icons = {settings:MdSettings,hospital:MdLocalHospital,pharmacy:MdLocalPharmacy,patient:MdPerson,user:MdAccountCircle,notice:MdInfo,review:MdRateReview};
function MenuIcon({name}) {const Icon=icons[name];return <Icon size={17} color="#36c78f" aria-hidden="true"/>;}
const items=[['비대면관리','settings'],['병원관리','hospital'],['약국관리','pharmacy'],['환자관리','patient'],['우버유저','user'],['태블릿 접수','settings'],['4.2.0','settings'],['접수/예약','hospital'],['병원CRM','hospital'],['공지사항','notice'],['리뷰관리','review'],['광고관리','user'],['굿닥유저','user'],['비대면 제휴신청 관리','settings']];
export const pages=['굿닥유저','회원 여부 조회','탈퇴·파기 요청'];
export default function Sidebar({page,onPage,open,toggle}){
 return <aside className={'nav '+(open?'opened':'')}><div className="brand"><img src={logo} alt="goodoc"/></div><nav aria-label="우버 메뉴">{items.map(([t,ic])=><React.Fragment key={t}><div className={'navitem '+(t==='굿닥유저'?'navgroup':'')}><MenuIcon name={ic}/>{t}<span>{t==='굿닥유저'?'⌄':'›'}</span></div>{t==='굿닥유저'&&<div className="subnav">{pages.map(x=><button aria-current={page===x?'page':undefined} key={x} onClick={()=>{onPage(x);toggle(false);}}>{x}</button>)}</div>}</React.Fragment>)}</nav></aside>;
}
