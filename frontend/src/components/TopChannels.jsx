import React from "react";

const defaultChannelsList = [
  { source: "Not Mapped", count: 6265, percentage: 36.03 },
  { source: "JustDial", count: 2453, percentage: 14.11 },
  { source: "College Leads", count: 1395, percentage: 8.02 },
  { source: "Website", count: 519, percentage: 2.98 },
  { source: "Sulekha", count: 92, percentage: 0.53 },
  { source: "Chat", count: 31, percentage: 0.18 },
  { source: "Unknown", count: 24, percentage: 0.14 },
  { source: "Telephony Outbound", count: 21, percentage: 0.12 },
  { source: "Telephony Inbound", count: 13, percentage: 0.07 },
  { source: "WhatsApp", count: 7, percentage: 0.04 },
  { source: "Social", count: 4, percentage: 0.02 },
];

const formatDateStr = (dStr) => {
  if (!dStr || dStr === "All Time") return "20/01/2025";
  const parts = dStr.split("-");
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return dStr;
};

const TopChannels = ({ channels, fromDate, toDate, onDrilldown }) => {
  const displayList =
    channels && channels.length > 0 ? channels : defaultChannelsList;

  const handleChannelClick = (source, e) => {
    e.stopPropagation();
    if (onDrilldown) {
      onDrilldown({
        title: `Leads from: ${source || "Not Mapped"}`,
        source: source,
        from: fromDate,
        to: toDate,
      });
    }
  };

  return (
    <div className="card channels-card">
      <div className="card-header">
        <h3 className="card-title">Top Performing Channels</h3>
        <span className="card-sub">
          Date Range: {formatDateStr(fromDate)} to {formatDateStr(toDate)}
        </span>
      </div>

      <div className="channels-table-wrapper">
        <table className="channels-table">
          <thead>
            <tr>
              <th className="th-channel">Traffic Channel/Publisher</th>
              <th className="th-lead">Lead</th>
              <th className="th-pct">Lead %</th>
            </tr>
          </thead>
          <tbody>
            {displayList.map((ch, idx) => (
              <tr
                key={idx}
                className="channel-row"
                onClick={(e) => handleChannelClick(ch.source, e)}
              >
                <td className="td-channel">
                  <span className="channel-title-text">
                    {ch.source || "Not Mapped"}
                  </span>
                  <span
                    className="channel-view-btn"
                    onClick={(e) => handleChannelClick(ch.source, e)}
                    title={`View ${ch.source} leads`}
                  >
                    View
                  </span>
                </td>
                <td className="td-lead">{ch.count.toLocaleString()}</td>
                <td className="td-pct">{ch.percentage.toFixed(2)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default TopChannels;
