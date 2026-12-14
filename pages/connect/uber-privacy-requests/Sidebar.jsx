import React from 'react';
import { MdSettings,MdLocalHospital,MdLocalPharmacy,MdPerson,MdAccountCircle,MdInfo,MdRateReview } from 'react-icons/md';
const icons = {settings:MdSettings,hospital:MdLocalHospital,pharmacy:MdLocalPharmacy,patient:MdPerson,user:MdAccountCircle,notice:MdInfo,review:MdRateReview};
function MenuIcon({name}) {const Icon=icons[name];return <Icon size={17} color="#36c78f" aria-hidden="true"/>;}
const items=[['비대면관리','settings'],['병원관리','hospital'],['약국관리','pharmacy'],['환자관리','patient'],['우버유저','user'],['태블릿 접수','settings'],['4.2.0','settings'],['접수/예약','hospital'],['병원CRM','hospital'],['공지사항','notice'],['리뷰관리','review'],['광고관리','user'],['플랫폼 유저','user'],['비대면 제휴신청 관리','settings']];
export const pages=['플랫폼 유저','회원 여부 조회','탈퇴·파기 요청'];
const emailPage = '이메일 발송 관리';
const paths = ['?view=users', '?view=membership', ''];

export default function Sidebar({ page, onPage, open, toggle, standalone = false }) {
  const visibleItems = standalone
    ? items.filter(([label]) => ['병원관리', '약국관리', '환자관리', '접수/예약', pages[0]].includes(label))
    : items;

  return (
    <aside className={open ? 'nav opened' : 'nav'}>
      <div className="brand"><span className="brand-mask" role="img" aria-label="플랫폼" /></div>
      <nav aria-label="우버 메뉴">
        {visibleItems.map(([label, icon]) => (
          <React.Fragment key={label}>
            <div className={label === pages[0] ? 'navitem navgroup' : 'navitem'}>
              <MenuIcon name={icon} />{label}<span aria-hidden="true">{label === pages[0] ? '⌄' : '›'}</span>
            </div>
            {label === pages[0] && (
              <div className="subnav">
                {pages.map((name, index) => standalone ? (
                  <a className="subnav-link" key={name} href={'./uber-privacy-requests.html' + paths[index]}>
                    {index === 2 ? '회원 탈퇴 처리' : name}
                  </a>
                ) : (
                  <button key={name} type="button" aria-current={page === name ? 'page' : undefined}
                    onClick={() => { onPage(name); toggle(false); }}>{name}</button>
                ))}
                <a className="subnav-link" href="./uber-email-management.html" aria-current={page === emailPage ? 'page' : undefined}>
                  {emailPage}
                </a>
              </div>
            )}
          </React.Fragment>
        ))}
      </nav>
    </aside>
  );
}
