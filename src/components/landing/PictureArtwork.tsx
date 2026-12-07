import { BellIcon, BoxIcon, CalendarIcon, HomeIcon, MoreIcon, RecordIcon, WalletIcon } from '@/components/app/NavIcons';
import { GLYFA_WORDMARK_URL, GREETING_BANNER_DESKTOP_URL, LANDING_APP_AVATAR_URL, QUICK_ACTION_ICON_URLS } from '@/data/assets';
import { pictureCopy } from '@/data/landingCopy';
import { cn } from '@/lib/cn';

// "Section 5" of the landing .fig, rebuilt from its parts. positions are on the 1440-wide
// stage that starts 389px into the section. Tobi's tablet frame was a stock screenshot of
// another company's site with our screen laid over it; only its dark edge ever showed, so
// that edge is drawn here instead and the stock image never ships

// shallow arch: 40px down at the edges, level in the middle, from the file's vector
const archPath = (height: number, dip: number) => `M0 ${dip}C0 ${dip} 171.8 0 710.2 0C1248.5 0 1440 ${dip} 1440 ${dip}L1440 ${height}L0 ${height}Z`;

const NAV = [
  { label: 'Home', Icon: HomeIcon, active: true },
  { label: 'Who owes', Icon: WalletIcon },
  { label: 'Stock', Icon: BoxIcon },
  { label: 'Calendar', Icon: CalendarIcon },
  { label: 'More', Icon: MoreIcon },
  { label: 'Record', Icon: RecordIcon },
];

const app = pictureCopy.app;

// the app's desktop home, at the size it sits in the tablet (Figma "H-3 · Home: set up")
function AppScreen() {
  return (
    <div className="absolute top-[33.6px] left-[147px] flex h-[842px] w-[1147px] flex-col overflow-hidden rounded-t-[10px] bg-white text-[#070b19]">
      <div className="flex h-[57.35px] shrink-0 items-center justify-between border-b-[0.8px] border-[#e8edf2] px-[25.5px]">
        <img src={GLYFA_WORDMARK_URL} alt="" className="h-[31.67px] w-[82px] object-contain object-left" />
        <div className="flex items-center gap-2">
          <img src={LANDING_APP_AVATAR_URL} alt="" className="size-[25.5px] rounded-full object-cover" />
          <span className="grid size-[25.5px] place-items-center rounded-full border-[0.8px] border-[#dce2eb] text-[#070b19] [&_svg]:size-[14px]">
            <BellIcon />
          </span>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 gap-[25.5px] px-[25.5px] py-[19.1px]">
        <div className="flex h-full w-[184.8px] shrink-0 flex-col gap-[4.8px] rounded-[22.3px] border-[0.8px] border-[#dce2eb] p-[12.7px]">
          {NAV.map(({ label, Icon, active }) => (
            <div
              key={label}
              className={cn(
                'flex items-center gap-[9.6px] px-[12.7px] py-[9.6px] text-[11.15px] font-semibold [&_svg]:size-[15.8px]',
                active ? 'rounded-[8px] border-[0.8px] border-r-4 border-[#eeff00] bg-[rgba(238,255,0,0.1)] text-[#070b19]' : 'rounded-[17.5px] text-[#4c5b73]',
              )}
            >
              <Icon />
              {label}
            </div>
          ))}
        </div>

        <div className="flex max-w-[764.7px] min-w-0 flex-1 flex-col gap-[15.9px] pt-[6.4px]">
          <div className="relative h-[83.6px] overflow-hidden rounded-[8px] bg-[#00f0ff]">
            <img src={GREETING_BANNER_DESKTOP_URL} alt="" className="absolute inset-0 size-full object-cover" />
            <div className="absolute top-1/2 left-[8px] -translate-y-1/2">
              <p className="font-head text-[19.1px] leading-[27px] font-semibold">{app.greeting}</p>
              <p className="text-[11.15px] leading-[17.5px] text-[#4c5b73]">{app.date}</p>
            </div>
          </div>

          <div className="flex gap-[8px]">
            {[
              [QUICK_ACTION_ICON_URLS.logJob, app.actions[0]],
              [QUICK_ACTION_ICON_URLS.addBooking, app.actions[1]],
              [QUICK_ACTION_ICON_URLS.shareLink, app.actions[2]],
            ].map(([icon, label]) => (
              <div key={label} className="flex h-[73.3px] w-[249.6px] flex-col items-center justify-center gap-[8px] rounded-[12.7px] border-[0.8px] border-[#dce2eb]">
                <img src={icon} alt="" className="size-[31.9px]" />
                <p className="text-[9.56px] font-semibold">{label}</p>
              </div>
            ))}
          </div>

          <div className="flex gap-[19.1px]">
            <div className="flex flex-1 flex-col gap-[9.6px]">
              <p className="text-[11.15px] font-semibold">{app.today}</p>
              {app.bookings.map((booking) => (
                <div key={booking.title} className="flex items-center gap-[8.8px] rounded-[11.15px] border-[0.7px] border-[#dce2eb] px-[11.15px] py-[10.4px]">
                  <div className="flex-1">
                    <p className="text-[11.15px] leading-[17.5px] font-medium">{booking.title}</p>
                    <p className="text-[9.56px] leading-[15.9px] text-[#4c5b73]">{booking.name}</p>
                  </div>
                  <span className="rounded-full bg-[#ecfdf3] px-[7.2px] py-[3.2px] text-[9.56px] leading-[12.7px] font-semibold text-[#067647]">{app.confirmed}</span>
                </div>
              ))}
            </div>
            <div className="flex flex-1 flex-col gap-[9.6px]">
              <p className="text-[11.15px] font-semibold">{app.thisMonth}</p>
              <div className="flex gap-[8px]">
                {app.stats.map((stat) => (
                  <div key={stat.label} className="flex h-[55.8px] w-[118.9px] flex-col items-center justify-center gap-[1.6px] rounded-[11.15px] bg-[#f4f6fa]">
                    <p className="font-head text-[15.9px] font-semibold">{stat.value}</p>
                    <p className="text-[9.56px] text-[#4c5b73]">{stat.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PictureArtwork() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <svg className="absolute top-[600.3px] left-0" width="1440" height="189.3" viewBox="0 0 1440 189.3">
        <path d={archPath(189.3, 40.5)} fill="#007782" />
      </svg>
      <svg className="absolute top-[632.8px] left-0" width="1440" height="180" viewBox="0 0 1440 180">
        <path d={archPath(180, 38.5)} fill="#0d0d0d" />
      </svg>

      {/* arcs, the teal panel and its glow */}
      {[
        { left: 302.4, top: -177.5, size: 835.2 },
        { left: 375.6, top: -104.3, size: 688.7 },
        { left: 453.5, top: -26.4, size: 533 },
      ].map((ring) => (
        <span key={ring.size} className="absolute rounded-full border-[1.4px] border-[#007782]" style={{ left: ring.left, top: ring.top, width: ring.size, height: ring.size }} />
      ))}
      <span className="absolute top-[7.6px] left-[154.7px] h-[544.5px] w-[1130.5px] rounded-[39.2px] bg-[#007782]" />
      <span className="absolute top-[-9px] left-[125px] h-[600px] w-[1190px] rounded-[60.2px] bg-[#007782] opacity-30 blur-[52.8px]" />

      {/* the tablet's dark edge */}
      <span className="absolute top-[22.6px] left-[97px] h-[838px] w-[1246px] rounded-[41.7px] bg-[#1c1c1c]" />
      <AppScreen />

      {/* fades the screen into the dark band */}
      <span
        className="absolute top-[475.8px] left-0 h-[503px] w-[1440px]"
        style={{ background: 'linear-gradient(to bottom, rgba(13,13,13,0) 1.8%, #0d0d0d 79.4%)' }}
      />
    </div>
  );
}
