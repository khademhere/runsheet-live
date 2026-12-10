import { RunSheetEvent } from '../types/runsheet';

export const SEED_EVENTS: RunSheetEvent[] = [
  {
    id: 'diu-cultural-night',
    title: 'DIU Cultural Night — Evening Showcase',
    venue: 'DIU Auditorium, Daffodil Smart City',
    startTime: '18:00',
    hardStopTime: '21:00',
    cues: [
      {
        id: 'diu-01',
        title: 'Doors Open & Holding Audio',
        durationMinutes: 15,
        status: 'DONE',
        stageAvNote:
          'House lights at 70%, warm amber wash on cyclorama. Run instrumental Rabindra-fusion holding playlist at -14 dB. Confirm Handheld Mics 1 & 2 battery levels at stage right.',
        mcCue:
          'Deliver two voice-of-god housekeeping announcements at 18:05 and 18:12 reminding students to take seats and silence phones before opening.',
        videographerNote:
          'Cam A captures wide establishing timelapse of auditorium filling up; Cam B roams foyer for attendee arrivals and club banner B-roll.',
      },
      {
        id: 'diu-02',
        title: 'Opening Welcome & National Anthem',
        durationMinutes: 10,
        status: 'ON AIR',
        stageAvNote:
          'Fade holding audio out smoothly, bring center spotlight to 90% for co-hosts. Cue National Anthem track (Track 01) on podium nod; project Bangladesh flag visual on LED wall.',
        mcCue:
          'Welcome faculty, guests, and students with high energy. Invite everyone to rise for the National Anthem, then hold 3 seconds of silence before introducing the Chief Guest.',
        videographerNote:
          'Cam A holds clean medium two-shot on MCs; Cam B pans across standing audience and VIP front row during the National Anthem.',
      },
      {
        id: 'diu-03',
        title: 'Chief Guest Speech & Crest Handover',
        durationMinutes: 20,
        status: 'NEXT UP',
        stageAvNote:
          'Unmute lectern gooseneck mic, lower stage wash to balanced white 5600K. Cue lower-third name graphic on LED backdrop; stagehands bring velvet crest tray from stage left at 18:40.',
        mcCue:
          'Read full title and designation accurately before inviting Chief Guest to lectern. Call Club President and Faculty Advisor onstage for the crest handover photo.',
        videographerNote:
          'Cam A locks tight lectern shot for clean speech audio sync; Cam B steps to center aisle for sharp close-up of the crest handover and smiles.',
      },
      {
        id: 'diu-04',
        title: 'Classical Folk Dance Ensemble',
        durationMinutes: 15,
        status: 'UPCOMING',
        stageAvNote:
          'Clear lectern to stage left wing in 30 seconds. Switch lighting preset to Preset 04 (deep crimson + gold floor wash). Play Folk Medley master WAV from FOH deck; zero vocal mics live.',
        mcCue:
          'Deliver a crisp 20-second intro from stage right wing while lectern clears; exit immediately as blackout cue drops for dancers’ entry.',
        videographerNote:
          'Cam A stays wide static from FOH riser to preserve full choreography symmetry; Cam B glides low along stage apron for footwork and costume detail.',
      },
      {
        id: 'diu-05',
        title: 'Acoustic Solo Performance',
        durationMinutes: 15,
        status: 'UPCOMING',
        stageAvNote:
          'Set single barstool, boom vocal Mic 3, and DI line on Channel 7 for electro-acoustic guitar. Dim stage to tight warm center pin-spot with subtle haze.',
        mcCue:
          'Hold a warm, conversational bridge while AV checks guitar DI line; ask audience to turn on phone flashlights for the final chorus.',
        videographerNote:
          'Cam A frames intimate medium close-up of vocalist and fretboard; Cam B captures backlit silhouette against glowing audience phone lights.',
      },
      {
        id: 'diu-06',
        title: 'Drama Club Stage Skit',
        durationMinutes: 25,
        status: 'UPCOMING',
        stageAvNote:
          'Bring two table props and three chairs onstage. Activate four headset/lapel mics (Ch 9–12) and check SFX cue sheet (doorbell, thunder, radio static) on QLab.',
        mcCue:
          'Introduce the Drama Club cast title and theme while crew sets chairs; stay backstage on standby for immediate pickup after final blackout.',
        videographerNote:
          'Cam A tracks full blocking width so actor entrances never clip; Cam B punches in on comedic expressions and front-row laughter reactions.',
      },
      {
        id: 'diu-07',
        title: 'Intermission & Sponsor Shoutout',
        durationMinutes: 15,
        status: 'UPCOMING',
        stageAvNote:
          'Raise house lights to 55% and loop sponsor partner reel on main LED screen. Backline crew rolls drum kit riser and guitar amps into position behind mid-stage curtain.',
        mcCue:
          'Give crisp shoutouts to title and refreshment sponsors, run one 2-minute trivia giveaway for front-balcony students, and announce 5-minute countdown to the band.',
        videographerNote:
          'Capture sponsor banner shots, refreshment stall bustle, and quick backstage hype clips of the headliner band tuning up.',
      },
      {
        id: 'diu-08',
        title: 'Headliner Campus Band Set',
        durationMinutes: 35,
        status: 'UPCOMING',
        stageAvNote:
          'Open mid-stage curtain, fire dynamic concert lighting (Preset 09 cyan/magenta chase + strobes on drops). Monitor wedge mix for lead vocals, bass DI, drum overheads, and keys.',
        mcCue:
          'Build peak crowd hype from offstage mic ("Let’s hear it for our headliners!") before band hits first chord. Keep transition tight—no extra banter.',
        videographerNote:
          'Cam A captures high-energy band wide and drum fills; Cam B works pit for crowd jump waves, guitar solos, and sing-along chorus energy.',
      },
      {
        id: 'diu-09',
        title: 'Vote of Thanks & Group Photo',
        durationMinutes: 15,
        status: 'UPCOMING',
        stageAvNote:
          'Fade band monitors, bring full bright stage wash to 100% for crisp photography. Hand Wireless Mic 1 to Organizing Secretary and project "Thank You" event backdrop.',
        mcCue:
          'Thank sponsors, volunteers, security, and AV crew by team name. Invite all performers and organizers onstage quickly for the mega group frame.',
        videographerNote:
          'Cam A shoots wide stage-to-crowd celebratory panorama; Cam B captures high-angle group photo bursts and candid hugs.',
      },
      {
        id: 'diu-10',
        title: 'Auditorium Clear-Out',
        durationMinutes: 10,
        status: 'UPCOMING',
        stageAvNote:
          'House lights 100%, play upbeat exit track at moderate level. Power down wireless mics, verify all handhelds returned to AV case before 21:00 venue cutoff.',
        mcCue:
          'Remind attendees to collect personal belongings, exit via east and west doors, and check the club Instagram page for the official aftermovie.',
        videographerNote:
          'Grab 30-second exit reactions from smiling students in the lobby, then back up dual SD cards immediately at FOH desk.',
      },
    ],
  },
  {
    id: 'tech-hackathon-ceremony',
    title: 'Tech Hackathon Opening & Prize-Giving Ceremony',
    venue: 'Innovation Lab & Main Seminar Hall',
    startTime: '10:00',
    hardStopTime: '13:30',
    cues: [
      {
        id: 'hack-01',
        title: 'Team Check-In & Demo Booths',
        durationMinutes: 25,
        status: 'DONE',
        stageAvNote:
          'Power on hall projectors with Hackathon Schedule slide loop and Wi-Fi SSID QR code. Test HDMI switchers A & B at demo desk with backup USB-C adapters ready.',
        mcCue:
          'Greet finalists at registration desk, verify phonetic pronunciation of all Top 5 team names, and remind team leads to drop pitch decks at AV desk by 10:20.',
        videographerNote:
          'Shoot tight B-roll of laptops, hardware prototypes, team badges, and mentors testing live builds at demo tables.',
      },
      {
        id: 'hack-02',
        title: 'Welcome & Challenge Recap',
        durationMinutes: 15,
        status: 'ON AIR',
        stageAvNote:
          'Dim front projector wash so slides stay razor-sharp. Play 90-second 24-hour hackathon highlight reel (audio peak -6 dB), then fade straight to MC Handheld Mic 1.',
        mcCue:
          'Celebrate the 24-hour sprint energy, read final submission stats (42 teams, 168 builders), and outline the 5-minute pitch + 3-minute Q&A rules.',
        videographerNote:
          'Cam A captures wide shot of hall and LED screen; Cam B catches exhausted-but-smiling finalist teams cheering during the recap reel.',
      },
      {
        id: 'hack-03',
        title: 'Chief Judge Keynote',
        durationMinutes: 20,
        status: 'NEXT UP',
        stageAvNote:
          'Load Chief Judge keynote deck on Presentation Mac (Input 1), test wireless clicker battery, and clip lavalier mic cleanly on lapel with handheld backup on lectern.',
        mcCue:
          'Introduce Chief Judge with industry background and judging criteria focus (impact, technical depth, live demo reliability).',
        videographerNote:
          'Cam A frames speaker + slide screen side-by-side; Cam B captures attentive student reactions and judges taking notes.',
      },
      {
        id: 'hack-04',
        title: 'Top 5 Team Live Pitches',
        durationMinutes: 60,
        status: 'UPCOMING',
        stageAvNote:
          'Run dual HDMI hot-swap so Team N+1 plugs in while Team N answers judge Q&A. Display large 5:00 countdown timer on stage confidence monitor; keep 2 wireless judge mics live.',
        mcCue:
          'Keep changeovers under 90 seconds per team. Enforce hard stop at 5:00 bell politely and queue the next finalist team in the right wing.',
        videographerNote:
          'Record clean direct feed of live demos alongside Cam A wide stage shot and Cam B judge Q&A reaction inserts.',
      },
      {
        id: 'hack-05',
        title: 'Judges Deliberation & Partner Video',
        durationMinutes: 25,
        status: 'UPCOMING',
        stageAvNote:
          'Escort judges to Glass Room B with tally tablets. Play platinum sponsor engineering video and run ambient synth playlist while slides display finalist project screenshots.',
        mcCue:
          'Interview two student builders briefly from the aisle mic about their toughest 3 AM bug fix to keep hall energy warm while judges finalize rankings.',
        videographerNote:
          'Capture discreet glass-wall shot of judges deliberating plus lively aisle interview clips with finalists.',
      },
      {
        id: 'hack-06',
        title: 'Faculty Panel Fireside (Cut for Pitch Buffer)',
        durationMinutes: 15,
        status: 'CUT',
        stageAvNote:
          'Cancelled to protect 13:30 seminar hall hard-stop; keep extra 4 chairs stowed backstage and skip panel lower-third graphics.',
        mcCue:
          'Do not announce panel session; transition straight from deliberation wrap into Champion Trophy & Prize Handover once envelopes arrive.',
        videographerNote:
          'Use saved buffer to swap batteries and position Cam B on tripod at center aisle before award winners are announced.',
      },
      {
        id: 'hack-07',
        title: 'Champion Trophy & Prize Handover',
        durationMinutes: 30,
        status: 'UPCOMING',
        stageAvNote:
          'Cue celebratory drumroll + fanfare sting (Track 04) for 2nd Runner-Up, 1st Runner-Up, and Champion reveals. Bring full bright stage wash for oversized prize cheques and trophies.',
        mcCue:
          'Build suspense cleanly—announce Best UI/UX and Special Mention first, then count up to Champion. Confirm exact spelling of team members before calling them up.',
        videographerNote:
          'Cam A holds crisp trophy handover frame; Cam B catches raw winning team jump-up reaction from seating aisle.',
      },
      {
        id: 'hack-08',
        title: 'Closing Photo & Media Wall',
        durationMinutes: 20,
        status: 'UPCOMING',
        stageAvNote:
          'Raise full house lights, switch LED wall to Champion Congratulations banner, and keep light upbeat music playing as teams move to foyer media wall.',
        mcCue:
          'Direct all winning teams, judges, and volunteers to center stage for the official group photo, then guide press/club photographers to the foyer step-and-repeat wall.',
        videographerNote:
          'Shoot 15-second Champion victory soundbite in front of media wall and verify all memory cards before wrapping at 13:30.',
      },
    ],
  },
  {
    id: 'campus-club-orientation',
    title: 'Campus Club Orientation & Cultural Jam',
    venue: 'Student Activity Center Amphitheater',
    startTime: '14:00',
    hardStopTime: '16:30',
    cues: [
      {
        id: 'club-01',
        title: 'Fresher Check-In & Welcome Beats',
        durationMinutes: 20,
        status: 'DONE',
        stageAvNote:
          'Run indie Bangla + lo-fi campus playlist through amphitheater PA at friendly conversation level. Verify QR registration banners and stage monitor positioning out of direct afternoon sun.',
        mcCue:
          'Mingle near entry arch with wireless mic for 2 minutes at 14:15 to nudge freshers from registration booths down into the front seating tiers.',
        videographerNote:
          'Capture sunlit wide shots of freshers collecting welcome stickers, signing the friendship board, and settling into amphitheater steps.',
      },
      {
        id: 'club-02',
        title: 'Club President Address',
        durationMinutes: 15,
        status: 'ON AIR',
        stageAvNote:
          'Fade welcome beats to 0 dB, enable Handheld Mic 1 with high-pass filter on for outdoor breeze. Display club year-in-review photo reel behind speaker.',
        mcCue:
          'Open with a warm bilingual welcome ("Welcome to your second home on campus!"), then hand off cleanly to the Club President.',
        videographerNote:
          'Frame President against full amphitheater crowd depth; pull two cutaway shots of freshers laughing and nodding.',
      },
      {
        id: 'club-03',
        title: 'Wing & Activity Showcase',
        durationMinutes: 25,
        status: 'NEXT UP',
        stageAvNote:
          'Prepare 2 handheld mics for rapid pass-off across 4 wing leads (Music, Drama, Photography, Event Ops). Advance wing photo slides manually on cue.',
        mcCue:
          'Keep each wing lead strictly to 5 minutes with playful banter transitions so pacing stays punchy and freshers remember where to sign up.',
        videographerNote:
          'Capture tight shots of each wing lead showing props/cameras and crowd reactions when signature annual flagship events are teased.',
      },
      {
        id: 'club-04',
        title: 'Interactive Q&A Icebreaker',
        durationMinutes: 20,
        status: 'UPCOMING',
        stageAvNote:
          'Activate Handheld Mic 2 as roving audience mic; keep gain conservative to prevent PA feedback near front speakers.',
        mcCue:
          'Run "Two Truths & a Campus Myth" icebreaker with 4 volunteers from the freshers batch, handing out club tote bags for best answers.',
        videographerNote:
          'Follow roving mic down the steps for candid student humor and genuine laughter for the recruitment reel.',
      },
      {
        id: 'club-05',
        title: 'Alumni Story Spotlight',
        durationMinutes: 15,
        status: 'UPCOMING',
        stageAvNote:
          'Set two stools center stage for quick fireside chat; check ambient wind noise on both handheld mics.',
        mcCue:
          'Ask two focused questions about how club backstage nights helped with leadership and career confidence; wrap crisply at 15:35.',
        videographerNote:
          'Hold clean over-the-shoulder two-shot alternating between MC and alumnus with shallow depth of field.',
      },
      {
        id: 'club-06',
        title: 'Open Mic & Acoustic Jam',
        durationMinutes: 30,
        status: 'UPCOMING',
        stageAvNote:
          'Patch cajon mic, acoustic guitar DI, and two vocal mics on Channels 3–6. Keep 3-minute sign-up roster taped to stage monitor so jam flows without dead air.',
        mcCue:
          'Encourage shy freshers onto the mic with roaring crowd claps; close the jam with a full-crowd campus anthem sing-along.',
        videographerNote:
          'Capture golden-hour side lighting on acoustic jam circle, clapping hands, and wide crowd sing-along.',
      },
      {
        id: 'club-07',
        title: 'Club Sign-Up Rush & Wrap-Up',
        durationMinutes: 20,
        status: 'UPCOMING',
        stageAvNote:
          'Switch back to upbeat closing playlist, keep one announcement mic live for wing table directions, and begin stowing spare cables at 16:20 for 16:30 curfew.',
        mcCue:
          'Point freshers to the four color-coded wing sign-up desks, announce Friday’s first audition time, and thank everyone for showing up.',
        videographerNote:
          'Film fast-paced montage of freshers signing wing rosters, group selfies, and crew packing down smoothly before sunset.',
      },
    ],
  },
];
