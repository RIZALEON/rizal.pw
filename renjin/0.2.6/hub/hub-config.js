/* RENJIN 0.2.6 RMAIL/RTOR/RWALLET subpage config. Public addresses only; no secrets.
   On the live static sites (GitHub Pages) there is no send door, so same-origin hub routes below answer 404/405
   and the page keeps mail queued in this browser's outbox. On a device hub that serves this site, the same routes
   can be answered by the hub (Neo mailbox :8752, RTOR node :4986, RPIPE :8900) without changing this page. */
window.RENJIN_HUB_CONFIG = {
  site: "rizal.pw",
  renjinPin: "826924afcd20515ecac10abac6a9a214e7a9d11136075f4e70625ddb783c51b1",
  ud: { name: "frankensteinrizal.unstoppable", cid: "QmWJF2iLL7NAtMEEquhqmMUTvVLZqGt89prHNmKhz6iADo" },
  rmail: {
    siteInboxes: ["/rmail/inbox.json"],
    peerSiteInboxes: location.hostname === "rizal.pw" ? ["https://rizal.info/rmail/inbox.json"] : (location.hostname === "rizal.info" ? ["https://rizal.pw/rmail/inbox.json"] : ["https://rizal.pw/rmail/inbox.json", "https://rizal.info/rmail/inbox.json"]),
    rtorLane: ["/rtor/rmail/index.json", "/rtor/feed.json"],
    hubMessages: ["/api/rmail/messages"],
    hubDrop: ["/api/rmail/drop"],
    loopbackMessages: ["http://127.0.0.1:8752/api/rmail/messages", "http://127.0.0.1:8797/api/rmail/messages"],
    loopbackDrop: ["http://127.0.0.1:8797/rmail/send", "http://127.0.0.1:8752/api/rmail/drop"],
    stagedOutbox: "renjin-hub/rmail/outbox.json"
  },
  bot: { sameOrigin: "/api/rsync/bot", loopback: "http://127.0.0.1:8752/api/rsync/bot" },
  rtor: { loopback: "http://127.0.0.1:4986", sameOrigin: "/api/rtor", publicChain: "/rtrackr/data/rghostchain.json", feed: "/rtor/feed.json" },
  rpipe: { loopback: "http://127.0.0.1:8900", sameOrigin: "/api/rpipe" },
  devices: ["neo", "17e", "moto", "pixel", "ipad", "rvm", "online sites", "ud site"]
};
