(function () {
  const api = window.GigFinderAPI;

  function setText(id, value) {
    const node = document.getElementById(id);
    if (node) node.textContent = String(value);
  }

  function renderList(id, rows, emptyMessage) {
    const list = document.getElementById(id);
    if (!list) return;
    list.textContent = '';
    if (!rows.length) {
      const item = document.createElement('li');
      item.textContent = emptyMessage;
      list.appendChild(item);
      return;
    }
    rows.forEach((row) => {
      const item = document.createElement('li');
      const label = document.createElement('span');
      label.textContent = row.name;
      const count = document.createElement('strong');
      count.textContent = String(row.count);
      item.append(label, count);
      list.appendChild(item);
    });
  }

  function renderBookingsPerMusician(rows) {
    const chart = document.getElementById('analytics-bookings-per-musician');
    const table = document.getElementById('analytics-top-musicians');
    if (!chart || !table) return;
    chart.textContent = '';
    table.textContent = '';
    const maxCount = Math.max(1, ...rows.map((row) => Number(row.booking_count || 0)));
    rows.forEach((row) => {
      const count = Number(row.booking_count || 0);
      const group = document.createElement('div');
      group.className = 'bar-group';
      const label = document.createElement('span');
      label.className = 'bar-label';
      label.textContent = row.name;
      const bars = document.createElement('div');
      bars.className = 'bars';
      const bar = document.createElement('span');
      bar.style.height = `${Math.max(4, (count / maxCount) * 100)}%`;
      bars.appendChild(bar);
      const value = document.createElement('strong');
      value.textContent = String(count);
      group.append(label, bars, value);
      chart.appendChild(group);

      const tableRow = document.createElement('tr');
      [
        row.name,
        String(row.performer_type).replace(/(^|[- ])\w/g, (letter) => letter.toUpperCase()),
        String(count),
        String(Number(row.accepted_count || 0)),
        String(Number(row.completed_count || 0))
      ].forEach((valueText) => {
        const cell = document.createElement('td');
        cell.textContent = valueText;
        tableRow.appendChild(cell);
      });
      table.appendChild(tableRow);
    });
    if (!rows.length) {
      const message = document.createElement('p');
      message.className = 'muted small';
      message.textContent = 'No active musician profiles are available.';
      chart.appendChild(message);
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.colSpan = 5;
      cell.textContent = message.textContent;
      row.appendChild(cell);
      table.appendChild(row);
    }
  }

  function renderMonths(rows) {
    const counts = new Map(rows.map((row) => [row.month, Number(row.booking_count || 0)]));
    const months = [];
    const current = new Date();
    for (let offset = 5; offset >= 0; offset -= 1) {
      const date = new Date(current.getFullYear(), current.getMonth() - offset, 1);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      months.push({
        name: date.toLocaleDateString('en', { month: 'short', year: 'numeric' }),
        count: counts.get(key) || 0
      });
    }
    renderList('analytics-booking-months', months, 'No booking trend data.');
  }

  async function loadAnalytics() {
    const status = document.getElementById('analytics-status');
    if (status) status.textContent = 'Loading analytics from MySQL...';
    try {
      const result = await api.request('/admin/analytics');
      const counts = result.counts;
      [
        ['users', counts.users],
        ['clients', counts.clients],
        ['active-clients', counts.active_clients],
        ['musicians', counts.individual_musicians],
        ['bands', counts.bands],
        ['members', counts.band_members],
        ['bookings', counts.bookings],
        ['accepted', counts.accepted_bookings],
        ['completed', counts.completed_bookings],
        ['pending', counts.pending_bookings]
      ].forEach(([key, value]) => {
        setText(`analytics-${key}`, Number(value || 0).toLocaleString());
        setText(`analytics-${key}-icon`, Number(value || 0).toLocaleString());
      });
      setText('analytics-status-total', Number(counts.bookings || 0).toLocaleString());
      renderList('analytics-genres', result.genres, 'No registered genres.');
      renderList('analytics-performer-types', result.performer_types, 'No performer profiles.');
      renderList('analytics-locations', result.locations, 'No musician locations.');
      renderList('analytics-members-per-band',
        result.members_per_band.map((band) => ({ name: band.name, count: band.member_count })),
        'No registered bands.');
      renderList('analytics-client-registration-months',
        result.client_registration_months.map((month) => ({ name: month.month, count: month.client_count })),
        'No client registrations in the reporting period.');
      renderList('analytics-client-bookings',
        result.client_bookings.map((client) => ({ name: client.name, count: client.booking_count })),
        'No client booking requests recorded.');
      renderList('analytics-booking-statuses', [
        { name: 'Pending', count: counts.pending_bookings },
        { name: 'Accepted', count: counts.accepted_bookings },
        { name: 'Completed', count: counts.completed_bookings },
        { name: 'Declined', count: counts.declined_bookings },
        { name: 'Cancelled', count: counts.cancelled_bookings }
      ], 'No bookings recorded.');
      renderMonths(result.booking_months);
      renderBookingsPerMusician(result.bookings_per_musician);
      if (status) status.textContent = 'Analytics refreshed from current database records.';
    } catch (error) {
      if (status) {
        status.textContent = error.message;
        status.classList.add('error-text');
      }
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (api) loadAnalytics();
  });
})();
