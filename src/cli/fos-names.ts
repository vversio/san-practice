// Command names from the contents pages of the Fabric OS Command Reference Manual, 53-1000044-01.
// Used only to tell "real but not simulated" apart from "no such command".
export const FOS_COMMAND_NAMES: ReadonlySet<string> = new Set(
  `
  aaaconfig agtcfgdefault agtcfgset agtcfgshow aliadd aliasjoin aliaspurge aliasshow alicreate alidelete
  aliremove alishow aptpolicy authutil backplanetest backport bannerset bannershow bcastshow bladedisable
  burninerrclear burninerrshow burninlevel burninstatus camtest centralmemorytest cfgactvshow cfgadd
  cfgcreate cfgdelete cfgdisable cfgenable cfgremove cfgsave cfgshow cfgsize cfgtransabort cfgtransshow
  chassisconfig chassisname chassisshow chipregshow cmitest configdefault configdownload configshow configure
  crossporttest date dbgshow defzone diagclearerror diagcommandshow diagdisablepost diagenablepost diagenv
  diagfaillimit diaghelp diagloopid diagmodeshow diagsetburnin diagsetcycle diagshow diagshowtime
  diagskiptests diagstatus diagstopburnin dlsreset dnsconfig enclosureshow errclear errdump errfilterset
  errmoduleshow errshow exit fabportshow fabretryshow fabricshow fabstateshow fabswitchshow fandisable
  fanenable fanshow fastboot fazoneadd fazonecreate fazonedelete fazoneremove fcipchiptest fcping fcplogclear
  fcplogenable fcpprobeshow fcprlsshow fcrchiptest fcrconfigure fcrdisable fcrenable fcrpathtest
  fcrphydevshow fcrproxyconfig fcrresourceshow fcrrouteshow fcrxlateconfig fdmicacheshow fdmishow ficonclear
  ficoncupset ficoncupshow ficonhelp ficonshow filtertest firmwaredownload firmwaredownloadstatus
  firmwarerestore fporttest frureplace fspfshow fwclassinit fwconfigreload fwconfigure fwhelp fwsamshow fwset
  fwsettodefault fwshow hadisable haenable hafailover hashow hasyncstart hasyncstop help historylastshow
  historymode historyshow httpcfgshow ifmodeset ifmodeshow interfaceshow iodreset iodset iodshow ipaddrset
  ipaddrshow islshow itemlist killtelnet licenseadd licensehelp licenseidshow licenseremove licenseshow
  linkcost login logout loopporttest lsdbshow memshow minicycle minispropshow mscapabilityshow msconfigure
  msplatshow msplatshowdbcb msplcleardb msplmgmtactivate msplmgmtdeactivate mstddisable mstdreadconfig myid
  nbrstateshow nodefind nsaliasshow nscamshow nsshow nszonemember pathinfo pdshow perfaddeemonitor
  perfaddipmonitor perfaddreadmonitor perfaddrwmonitor perfaddscsimonitor perfaddusermonitor
  perfaddwritemonitor perfcfgclear perfcfgrestore perfcfgsave perfclearalpacrc perfcleareemonitor
  perfclearfiltermonitor perfdeleemonitor perfdelfiltermonitor perfhelp perfmonitorshow perfsetporteemask
  perfshowalpacrc perfshoweemonitor perfshowfiltermonitor perfshowporteemask pkicreate pkiremove pkishow
  portalpashow portcamshow portcfg portcfgdefault portcfgeport portcfgexport portcfggport portcfglongdistance
  portcfglport portcfgnpivport portcfgpersistentdisable portcfgpersistentenable portcfgshow portcfgspeed
  portcfgtrunkport portcfgvexport portcmd portdebug portdisable porterrshow portflagsshow portledtest
  portlogclear portlogconfigshow portlogdump portlogdumpport portlogeventshow portloginshow portlogpdisc
  portlogresize portlogshow portlogshowport portlogtypedisable portloopbacktest portname portperfshow
  portregtest portrouteshow portshow portstats64show portstatsclear portstatsshow portswap portswapdisable
  portswapenable portswapshow porttest powerofflistset powerofflistshow psshow qloopadd qloopcreate
  qloopdelete qloopremove qloopshow rcsdisabled reboot routehelp savecore secactivesize secauthsecret
  seccertutil secdefinesize secfabricshow secfcsfailover secglobalshow sechelp secmodedisable secmodeenable
  secmodeshow secnonfcspasswd secpolicyabort secpolicyactivate secpolicyadd secpolicydump secpolicyremove
  secpolicysave secpolicyshow sectemppasswdreset sectemppasswdset sectransabort secversionreset sensorshow
  setdbg setgbicmode setmediamode setmodem setsfpmode setsplbmode setverbose sfpshow shellflowcontroldisable
  shellflowcontrolenable slotpoweroff slotpoweron slotshow sltest snmpmibcapset snmpmibcapshow spinfab
  spinjitter supportffdc supportftp supportshow supportshowcfgdisable supportshowcfgenable supportshowcfgshow
  switchbeacon switchcfgpersistentdisable switchcfgpersistentenable switchcfgspeed switchcfgtrunk
  switchdisable switchenable switchname switchreboot switchshow switchshutdown switchstatuspolicyset
  switchstatuspolicyshow switchstatusshow switchuptime syslogdfacility syslogdipadd syslogdipremove
  sysshutdown systemverification tempshow timeout topologyshow traceftp tracetrig trackchangeshelp
  trackchangesset trackchangesshow trunkdebug trunkshow tsclockserver tstimezone turboramtest txdpath uptime
  urouteconfig urouteremove urouteshow zone zoneadd zonecreate zonedelete zonehelp zoneobjectcopy
  zoneobjectexpunge zoneobjectrename zoneremove zoneshow
  `.trim().split(/\s+/),
);
