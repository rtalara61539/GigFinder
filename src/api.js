(function () {
  const apiBase = `${window.location.protocol}//${window.location.hostname}:3000/api`;

  async function request(path, options) {
    const config = Object.assign({ credentials: 'include' }, options || {});
    config.headers = Object.assign({}, config.headers || {});
    if (config.body && typeof config.body !== 'string') {
      config.headers['Content-Type'] = 'application/json';
      config.body = JSON.stringify(config.body);
    }

    const response = await fetch(`${apiBase}${path}`, config);
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Request failed (${response.status}).`);
    return data;
  }

  function showStatus(node, message, isError) {
    if (!node) return;
    node.textContent = message;
    node.setAttribute('aria-live', 'polite');
    node.style.color = isError ? '#b42318' : '#16794b';
  }

  function dashboardFor(role) {
    if (role === 'musician') return 'musician-dashboard.html';
    if (role === 'admin') return 'admin-dashboard.html';
    return 'client-dashboard.html';
  }

  document.addEventListener('DOMContentLoaded', function () {
    const musicianLoginForm = document.getElementById('musician-login-form');
    if (musicianLoginForm) {
      musicianLoginForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        const status = musicianLoginForm.querySelector('[data-api-status]');
        const button = musicianLoginForm.querySelector('button[type="submit"]');
        button.disabled = true;
        try {
          const result = await request('/auth/login', {
            method: 'POST',
            body: {
              email: musicianLoginForm.elements.email.value,
              password: musicianLoginForm.elements.password.value,
              expected_role: 'musician'
            }
          });
          if (result.user.role !== 'musician') {
            throw new Error('This account is not registered as a musician.');
          }
          window.location.href = 'musician-dashboard.html';
        } catch (error) {
          showStatus(status, error.message, true);
        } finally {
          button.disabled = false;
        }
      });
    }

    const loginForm = document.getElementById('login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        const status = loginForm.querySelector('[data-api-status]');
        const button = loginForm.querySelector('button[type="submit"]');
        button.disabled = true;
        try {
          const result = await request('/auth/login', {
            method: 'POST',
            body: {
              email: loginForm.elements.email.value,
              password: loginForm.elements.password.value
            }
          });
          const requestedPage = new URLSearchParams(window.location.search).get('next');
          let nextPage = '';
          if (requestedPage) {
            const target = new URL(requestedPage, window.location.href);
            if (target.origin === window.location.origin) {
              nextPage = `${target.pathname}${target.search}${target.hash}`;
            }
          }
          window.location.href = nextPage || dashboardFor(result.user.role);
        } catch (error) {
          showStatus(status, error.message, true);
        } finally {
          button.disabled = false;
        }
      });
    }

    [
      { id: 'client-register-form', role: 'client' },
      { id: 'musician-register-form', role: 'musician' }
    ].forEach(function (formConfig) {
      const form = document.getElementById(formConfig.id);
      if (!form) return;
      form.addEventListener('submit', async function (event) {
        event.preventDefault();
        const status = form.querySelector('[data-api-status]');
        const button = form.querySelector('button[type="submit"]');
        button.disabled = true;
        try {
          const result = await request('/auth/register', {
            method: 'POST',
            body: {
              name: form.elements.name.value,
              email: form.elements.email.value,
              password: form.elements.password.value,
              genre: form.elements.genre ? form.elements.genre.value : '',
              role: formConfig.role
            }
          });
          window.location.href = dashboardFor(result.user.role);
        } catch (error) {
          showStatus(status, error.message, true);
        } finally {
          button.disabled = false;
        }
      });
    });

    const musicianSelect = document.getElementById('booking-musician');
    if (musicianSelect) {
      const selectedArtist = new URLSearchParams(window.location.search).get('artist');
      function updateBookingSummary(musician) {
        const rows = document.querySelectorAll('.summary-box > div');
        if (rows.length < 3) return;
        const performerValue = document.createElement('div');
        performerValue.className = 'muted';
        performerValue.textContent = `${musician.name} • ${musician.performer_type}`;
        rows[0].replaceChildren(document.createElement('strong'), performerValue);
        rows[0].firstElementChild.textContent = 'Selected performer';
        const rateValue = document.createElement('div');
        rateValue.className = 'muted';
        rateValue.textContent = `₱${Number(musician.hourly_rate || 0).toLocaleString('en-PH')}/hr`;
        rows[2].replaceChildren(document.createElement('strong'), rateValue);
        rows[2].firstElementChild.textContent = 'Estimated cost';
      }
      request('/musicians?available_only=true')
        .then(function (result) {
          result.musicians.forEach(function (musician) {
            if (musicianSelect.querySelector(`option[value="${musician.id}"]`)) return;
            const option = document.createElement('option');
            option.value = musician.id;
            option.textContent = [musician.name, musician.genre].filter(Boolean).join(' · ');
            musicianSelect.appendChild(option);
            const slug = musician.name.toLowerCase().replace(/&/g, ' ')
              .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
            if (selectedArtist && (String(musician.id) === selectedArtist || slug === selectedArtist)) {
              option.selected = true;
              updateBookingSummary(musician);
            }
          });
          async function checkSelectedAvailability() {
            const musicianId = musicianSelect.value;
            const date = document.getElementById('eventDate') ? document.getElementById('eventDate').value : '';
            const start = document.getElementById('bookingTime') ? document.getElementById('bookingTime').value : '';
            const end = document.getElementById('bookingEndTime') ? document.getElementById('bookingEndTime').value : '';
            if (!musicianId || !date || !start || !end) return;
            try {
              const schedule = await request(`/musicians/${encodeURIComponent(musicianId)}/schedule`);
              const unavailable = schedule.schedule.filter(function (slot) {
                if (slot.schedule_type !== 'unavailable' || slot.schedule_date !== date) return false;
                const slotStart = slot.start_time || '00:00:00';
                const slotEnd = slot.end_time || '23:59:59';
                return slotStart < end && slotEnd > start;
              });
              showStatus(document.getElementById('booking-api-status'),
                unavailable.length ? 'This requested time is marked unavailable.' : 'The selected time is available for request.', unavailable.length);
            } catch (error) {
              showStatus(document.getElementById('booking-api-status'), error.message, true);
            }
          }
          ['eventDate', 'bookingTime', 'bookingEndTime'].forEach(function (id) {
            const field = document.getElementById(id);
            if (field) field.addEventListener('change', checkSelectedAvailability);
          });
          musicianSelect.addEventListener('change', function () {
            const selected = result.musicians.find((musician) => String(musician.id) === musicianSelect.value);
            if (selected) updateBookingSummary(selected);
            checkSelectedAvailability();
          });
        })
        .catch(function (error) {
          showStatus(document.getElementById('booking-api-status'), error.message, true);
        });
    }

    const bookingsTable = document.getElementById('bookings-list');
    if (bookingsTable) {
      request('/bookings')
        .then(function (result) {
          bookingsTable.textContent = '';
          const emptyMessage = document.getElementById('no-bookings-msg');
          if (!result.bookings.length) {
            if (emptyMessage) emptyMessage.style.display = '';
            return;
          }
          if (emptyMessage) emptyMessage.style.display = 'none';
          result.bookings.forEach(function (booking) {
            const row = document.createElement('tr');
            [
              booking.title,
              booking.date,
              booking.musician_name || 'Not assigned',
              booking.location,
              `₱${Number(booking.amount || 0).toLocaleString()}`,
              booking.status
            ].forEach(function (value) {
              const cell = document.createElement('td');
              cell.textContent = value || '';
              row.appendChild(cell);
            });
            bookingsTable.appendChild(row);
          });
        })
        .catch(function (error) {
          showStatus(document.getElementById('booking-list-status'), error.message, true);
        });
    }

    const requestList = document.getElementById('booking-request-list');
    if (requestList) {
      const status = document.getElementById('booking-request-status');
      const count = document.getElementById('booking-request-count');

      function makeTextElement(tag, text, className) {
        const element = document.createElement(tag);
        element.textContent = text || '';
        if (className) element.className = className;
        return element;
      }

      function renderRequests(bookings) {
        requestList.textContent = '';
        const pending = bookings.filter(function (booking) { return booking.status === 'pending'; });
        if (count) count.textContent = String(pending.length);
        if (!bookings.length) {
          showStatus(status, 'No booking requests yet.', false);
          return;
        }

        bookings.forEach(function (booking) {
          const card = document.createElement('article');
          card.className = 'card booking-request-detail';
          const header = document.createElement('div');
          header.className = 'booking-request-header';
          const titleGroup = document.createElement('div');
          titleGroup.appendChild(makeTextElement('span', booking.status, 'badge'));
          titleGroup.appendChild(makeTextElement('h3', booking.title));
          titleGroup.appendChild(makeTextElement('p', `Requested by ${booking.client_name} · ${booking.date}`, 'section-subtitle'));
          header.appendChild(titleGroup);
          card.appendChild(header);

          const grid = document.createElement('div');
          grid.className = 'booking-request-grid';
          [
            ['Event date', `${booking.date}${booking.time ? ` · ${booking.time}` : ''}`],
            ['Location', booking.location],
            ['Amount', `₱${Number(booking.amount || 0).toLocaleString()}`],
            ['Client', booking.client_name]
          ].forEach(function (item) {
            const field = document.createElement('div');
            field.appendChild(makeTextElement('span', item[0]));
            field.appendChild(makeTextElement('strong', item[1]));
            grid.appendChild(field);
          });
          card.appendChild(grid);
          if (booking.details) {
            const note = document.createElement('div');
            note.className = 'booking-request-note';
            note.appendChild(makeTextElement('strong', 'Client notes'));
            note.appendChild(makeTextElement('p', booking.details));
            card.appendChild(note);
          }

          if (booking.status === 'pending') {
            const actions = document.createElement('div');
            actions.className = 'booking-request-actions';
            ['accepted', 'declined'].forEach(function (nextStatus) {
              const button = document.createElement('button');
              button.type = 'button';
              button.className = nextStatus === 'accepted' ? 'btn btn-primary' : 'btn btn-secondary';
              button.textContent = nextStatus === 'accepted' ? 'Accept request' : 'Decline';
              button.addEventListener('click', async function () {
                button.disabled = true;
                try {
                  await request(`/bookings/${encodeURIComponent(booking.id)}/status`, {
                    method: 'PATCH',
                    body: { status: nextStatus }
                  });
                  await loadRequests();
                } catch (error) {
                  showStatus(status, error.message, true);
                  button.disabled = false;
                }
              });
              actions.appendChild(button);
            });
            card.appendChild(actions);
          }
          if (booking.status === 'accepted') {
            const actions = document.createElement('div');
            actions.className = 'booking-request-actions';
            const cancelButton = document.createElement('button');
            cancelButton.type = 'button';
            cancelButton.className = 'btn btn-secondary';
            cancelButton.textContent = 'Cancel confirmed booking';
            cancelButton.addEventListener('click', async function () {
              const reason = window.prompt('Reason for cancellation:', '');
              if (!reason || !reason.trim()) return;
              if (!window.confirm('Cancel this confirmed booking?')) return;
              cancelButton.disabled = true;
              try {
                await request(`/bookings/${encodeURIComponent(booking.id)}/cancel`, {
                  method: 'PATCH',
                  body: { reason: reason.trim() }
                });
                await loadRequests();
              } catch (error) {
                showStatus(status, error.message, true);
                cancelButton.disabled = false;
              }
            });
            actions.appendChild(cancelButton);
            card.appendChild(actions);
          }
          requestList.appendChild(card);
        });
        showStatus(status, '', false);
      }

      async function loadRequests() {
        const result = await request('/bookings');
        renderRequests(result.bookings);
      }

      loadRequests().catch(function (error) {
        showStatus(status, error.message, true);
      });
    }

    const rescheduleRequestList = document.getElementById('reschedule-request-list');
    if (rescheduleRequestList) {
      const status = document.getElementById('reschedule-request-status');

      async function loadReschedules() {
        showStatus(status, 'Loading rescheduling requests...', false);
        const result = await request('/reschedules');
        rescheduleRequestList.textContent = '';
        const pending = result.reschedules.filter(function (item) { return item.status === 'pending'; });
        if (!pending.length) {
          showStatus(status, 'No pending rescheduling requests.', false);
          return;
        }
        pending.forEach(function (item) {
          const card = document.createElement('article');
          card.className = 'card';
          card.style.marginBottom = '10px';
          const title = document.createElement('strong');
          title.textContent = item.event_name;
          const original = document.createElement('div');
          original.className = 'muted';
          original.textContent = `Original: ${item.original_date} ${item.original_start_time}-${item.original_end_time}`;
          const proposed = document.createElement('div');
          proposed.className = 'muted';
          proposed.textContent = `Proposed: ${item.proposed_date} ${item.proposed_start_time}-${item.proposed_end_time}`;
          const reason = document.createElement('div');
          reason.className = 'muted';
          reason.textContent = `Reason: ${item.reason}`;
          const actions = document.createElement('div');
          actions.className = 'inline-actions';
          actions.style.marginTop = '10px';
          ['accepted', 'rejected'].forEach(function (nextStatus) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = nextStatus === 'accepted' ? 'btn btn-primary' : 'btn btn-secondary';
            button.textContent = nextStatus === 'accepted' ? 'Approve reschedule' : 'Reject';
            button.addEventListener('click', async function () {
              if (!window.confirm(`${nextStatus === 'accepted' ? 'Approve' : 'Reject'} this rescheduling request?`)) return;
              button.disabled = true;
              try {
                await request(`/reschedules/${encodeURIComponent(item.reschedule_id)}/status`, {
                  method: 'PATCH',
                  body: { status: nextStatus }
                });
                await loadReschedules();
              } catch (error) {
                showStatus(status, error.message, true);
                button.disabled = false;
              }
            });
            actions.appendChild(button);
          });
          card.appendChild(title);
          card.appendChild(original);
          card.appendChild(proposed);
          card.appendChild(reason);
          card.appendChild(actions);
          rescheduleRequestList.appendChild(card);
        });
        showStatus(status, `${pending.length} pending request(s).`, false);
      }
      loadReschedules().catch(function (error) { showStatus(status, error.message, true); });
    }

    const landingMusicianList = document.getElementById('landing-musician-list');
    if (landingMusicianList) {
      Promise.all([request('/musicians'), request('/public/stats')])
        .then(function ([musicianResult, stats]) {
          const count = Number(stats.individual_musicians || 0);
          ['landing-musician-count', 'landing-trust-musicians'].forEach(function (id) {
            const node = document.getElementById(id);
            if (node) node.textContent = String(count);
          });
          const bandCount = document.getElementById('landing-band-count');
          if (bandCount) bandCount.textContent = String(Number(stats.bands || 0));
          const eventCount = document.getElementById('landing-event-count');
          if (eventCount) eventCount.textContent = String(Number(stats.events || 0));

          if (!musicianResult.musicians.length) {
            const item = document.createElement('li');
            item.className = 'musician-item';
            item.textContent = 'No registered local musicians available yet.';
            landingMusicianList.textContent = '';
            landingMusicianList.appendChild(item);
            return;
          }
          landingMusicianList.textContent = '';
          musicianResult.musicians.slice(0, 3).forEach(function (musician) {
            const item = document.createElement('li');
            item.className = 'musician-item';
            const meta = document.createElement('div');
            meta.className = 'musician-meta';
            const avatar = document.createElement('div');
            avatar.className = 'musician-avatar';
            avatar.textContent = musician.name.split(' ').map(function (part) { return part[0] || ''; }).join('').slice(0, 2).toUpperCase();
            const details = document.createElement('div');
            const name = document.createElement('strong');
            name.textContent = musician.name;
            const muted = document.createElement('div');
            muted.className = 'muted';
            const performerType = String(musician.performer_type || 'musician')
              .replace(/(^|[- ])\w/g, (letter) => letter.toUpperCase());
            const availability = musician.is_available ? 'Available' : 'Unavailable';
            muted.textContent = `${performerType} • ${musician.genre || 'Genre not specified'} • ${musician.location || 'Davao del Sur'} • ${availability} • ₱${Number(musician.hourly_rate || 0).toLocaleString('en-PH')}/hr`;
            details.appendChild(name);
            details.appendChild(muted);
            meta.appendChild(avatar);
            meta.appendChild(details);
            const link = document.createElement('a');
            link.className = 'btn btn-secondary';
            link.href = `booking.html?artist=${encodeURIComponent(musician.id)}&view=client`;
            link.textContent = 'Book';
            item.appendChild(meta);
            item.appendChild(link);
            landingMusicianList.appendChild(item);
          });
        })
        .catch(function (error) {
          ['landing-musician-count', 'landing-trust-musicians', 'landing-band-count', 'landing-event-count']
            .forEach(function (id) {
              const node = document.getElementById(id);
              if (node) node.textContent = '—';
            });
          if (landingMusicianList) {
            const item = document.createElement('li');
            item.className = 'musician-item';
            item.textContent = 'Homepage data could not be loaded. Please try again later.';
            landingMusicianList.textContent = '';
            landingMusicianList.appendChild(item);
          }
          console.error('Could not load live homepage data:', error);
        });
    }

    const notificationList = document.getElementById('notification-list');
    if (notificationList) {
      const status = document.getElementById('notification-status');
      const markAll = document.getElementById('mark-all-notifications');

      async function loadNotifications() {
        showStatus(status, 'Loading notifications...', false);
        const result = await request('/notifications');
        notificationList.textContent = '';
        if (!result.notifications.length) {
          showStatus(status, 'No notifications available yet.', false);
          return;
        }
        result.notifications.forEach(function (notification) {
          const item = document.createElement('div');
          item.className = 'notification-item';
          const content = document.createElement('div');
          const title = document.createElement('strong');
          title.textContent = notification.title;
          const message = document.createElement('div');
          message.className = 'muted';
          message.textContent = notification.message;
          content.appendChild(title);
          content.appendChild(message);
          item.appendChild(content);
          const badge = document.createElement('button');
          badge.type = 'button';
          badge.className = 'badge';
          badge.textContent = notification.is_read ? 'Read' : 'Mark read';
          badge.disabled = Boolean(notification.is_read);
          badge.addEventListener('click', async function () {
            try {
              await request(`/notifications/${encodeURIComponent(notification.notification_id)}/read`, { method: 'PATCH' });
              await loadNotifications();
            } catch (error) {
              showStatus(status, error.message, true);
            }
          });
          item.appendChild(badge);
          notificationList.appendChild(item);
        });
        showStatus(status, `${result.notifications.length} notification(s).`, false);
      }

      if (markAll) markAll.addEventListener('click', async function () {
        markAll.disabled = true;
        try {
          await request('/notifications/read-all', { method: 'PATCH' });
          await loadNotifications();
        } catch (error) {
          showStatus(status, error.message, true);
        } finally {
          markAll.disabled = false;
        }
      });
      loadNotifications().catch(function (error) { showStatus(status, error.message, true); });
    }

    const historyTable = document.getElementById('booking-history-list');
    if (historyTable) {
      const status = document.getElementById('booking-history-status');
      const search = document.getElementById('booking-history-search');
      const filter = document.getElementById('booking-history-filter');
      const sort = document.getElementById('booking-history-sort');
      let bookings = [];

      function renderHistory() {
        const query = search ? search.value.trim().toLowerCase() : '';
        const selected = filter ? filter.value : 'all';
        let rows = bookings.filter(function (booking) {
          const matchesStatus = selected === 'all' || booking.status === selected;
          const haystack = [booking.title, booking.client_name, booking.musician_name, booking.location, booking.status].join(' ').toLower();
          return matchesStatus && (!query || haystack.includes(query));
        });
        rows.sort(function (a, b) {
          const direction = sort && sort.value === 'oldest' ? 1 : -1;
          return (String(a.date).localeCompare(String(b.date)) || String(a.time || '').localeCompare(String(b.time || ''))) * direction;
        });
        historyTable.textContent = '';
        if (!rows.length) {
          showStatus(status, 'No booking records available yet.', false);
          return;
        }
        rows.forEach(function (booking) {
          const row = document.createElement('tr');
          const values = [
            booking.title,
            `${booking.date}${booking.time ? ` · ${booking.time}` : ''}${booking.end_time ? `–${booking.end_time}` : ''}`,
            booking.location || '',
            booking.musician_name || booking.client_name || '',
            `₱${Number(booking.amount || 0).toLocaleString('en-PH')}`,
            booking.status,
            booking.payment_status || 'pending',
            booking.cancelled_reason || '—'
          ];
          values.forEach(function (value) {
            const cell = document.createElement('td');
            cell.textContent = value || '';
            row.appendChild(cell);
          });
          if (['pending', 'accepted'].includes(booking.status)) {
            const actionCell = document.createElement('td');
            actionCell.style.whiteSpace = 'nowrap';
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'btn btn-secondary';
            button.textContent = 'Cancel';
            button.addEventListener('click', async function () {
              const reason = window.prompt('Reason for cancellation:', '');
              if (!reason || !reason.trim()) return;
              if (!window.confirm('Cancel this booking? This action cannot be reversed.')) return;
              button.disabled = true;
              try {
                await request(`/bookings/${encodeURIComponent(booking.id)}/cancel`, { method: 'PATCH', body: { reason: reason.trim() } });
                await loadHistory();
              } catch (error) {
                showStatus(status, error.message, true);
                button.disabled = false;
              }
            });
            actionCell.appendChild(button);
            if (booking.status === 'accepted') {
              const rescheduleButton = document.createElement('button');
              rescheduleButton.type = 'button';
              rescheduleButton.className = 'btn';
              rescheduleButton.textContent = 'Reschedule';
              rescheduleButton.style.marginLeft = '6px';
              rescheduleButton.addEventListener('click', async function () {
                const date = window.prompt('Proposed new date (YYYY-MM-DD):', booking.date);
                if (!date) return;
                const start = window.prompt('Proposed start time (HH:MM):', booking.time || '09:00');
                if (!start) return;
                const end = window.prompt('Proposed end time (HH:MM):', booking.end_time || '10:00');
                if (!end) return;
                const reason = window.prompt('Reason for rescheduling:', '');
                if (!reason || !reason.trim()) return;
                rescheduleButton.disabled = true;
                try {
                  await request(`/bookings/${encodeURIComponent(booking.id)}/reschedule`, {
                    method: 'POST',
                    body: { date, start_time: start, end_time: end, reason: reason.trim() }
                  });
                  showStatus(status, 'Rescheduling request sent to the musician.', false);
                  await loadHistory();
                } catch (error) {
                  showStatus(status, error.message, true);
                  rescheduleButton.disabled = false;
                }
              });
              actionCell.appendChild(rescheduleButton);
            }
            row.appendChild(actionCell);
          } else {
            const actionCell = document.createElement('td');
            actionCell.textContent = '—';
            row.appendChild(actionCell);
          }
          historyTable.appendChild(row);
        });
        showStatus(status, `${rows.length} booking record(s).`, false);
      }

      async function loadHistory() {
        showStatus(status, 'Loading booking records...', false);
        const result = await request('/bookings');
        bookings = result.bookings;
        renderHistory();
      }
      if (search) search.addEventListener('input', renderHistory);
      if (filter) filter.addEventListener('change', renderHistory);
      if (sort) sort.addEventListener('change', renderHistory);
      loadHistory().catch(function (error) { showStatus(status, error.message, true); });
    }

    const rescheduleHistoryList = document.getElementById('reschedule-history-list');
    if (rescheduleHistoryList) {
      const status = document.getElementById('reschedule-history-status');
      request('/reschedules')
        .then(function (result) {
          rescheduleHistoryList.textContent = '';
          if (!result.reschedules.length) {
            showStatus(status, 'No rescheduling history available.', false);
            return;
          }
          result.reschedules.forEach(function (item) {
            const card = document.createElement('article');
            card.className = 'card';
            card.style.marginBottom = '10px';
            const title = document.createElement('strong');
            title.textContent = `${item.event_name} — ${item.status}`;
            const original = document.createElement('div');
            original.className = 'muted';
            original.textContent = `Original: ${item.original_date} ${item.original_start_time}-${item.original_end_time}`;
            const proposed = document.createElement('div');
            proposed.className = 'muted';
            proposed.textContent = `Proposed: ${item.proposed_date} ${item.proposed_start_time}-${item.proposed_end_time}`;
            const reason = document.createElement('div');
            reason.className = 'muted';
            reason.textContent = `Reason: ${item.reason}`;
            card.appendChild(title);
            card.appendChild(original);
            card.appendChild(proposed);
            card.appendChild(reason);
            rescheduleHistoryList.appendChild(card);
          });
          showStatus(status, `${result.reschedules.length} rescheduling record(s).`, false);
        })
        .catch(function (error) { showStatus(status, error.message, true); });
    }

    const scheduleForm = document.getElementById('schedule-form');
    if (scheduleForm) {
      const list = document.getElementById('schedule-list');
      const status = document.getElementById('schedule-status');
      const calendar = document.getElementById('schedule-calendar');
      const calendarHeading = document.getElementById('calendar-heading');
      let scheduleRecords = [];
      let calendarMonth = new Date();
      calendarMonth.setDate(1);

      function renderCalendar() {
        if (!calendar) return;
        calendar.textContent = '';
        const year = calendarMonth.getFullYear();
        const month = calendarMonth.getMonth();
        if (calendarHeading) {
          calendarHeading.textContent = calendarMonth.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' });
        }
        ['S', 'M', 'T', 'W', 'T', 'F', 'S'].forEach(function (label) {
          const head = document.createElement('div');
          head.className = 'day-head';
          head.textContent = label;
          calendar.appendChild(head);
        });
        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        for (let i = 0; i < firstDay; i += 1) {
          const blank = document.createElement('div');
          blank.className = 'day-cell';
          calendar.appendChild(blank);
        }
        for (let day = 1; day <= daysInMonth; day += 1) {
          const date = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const cell = document.createElement('div');
          cell.className = 'day-cell';
          cell.textContent = String(day);
          const slots = scheduleRecords.filter(function (slot) { return slot.schedule_date === date; });
          if (slots.some(function (slot) { return slot.schedule_type === 'booked'; })) {
            cell.classList.add('active');
            cell.title = 'Confirmed booking';
          } else if (slots.some(function (slot) { return slot.schedule_type === 'pending'; })) {
            cell.style.background = '#fef3c7';
            cell.title = 'Pending booking';
          } else if (slots.some(function (slot) { return slot.schedule_type === 'completed'; })) {
            cell.style.background = '#dbeafe';
            cell.title = 'Completed booking';
          } else if (slots.some(function (slot) { return slot.schedule_type === 'cancelled'; })) {
            cell.style.background = '#fecaca';
            cell.title = 'Cancelled booking';
          } else if (slots.some(function (slot) { return slot.schedule_type === 'unavailable'; })) {
            cell.style.background = '#fee2e2';
            cell.title = 'Unavailable';
          } else if (slots.some(function (slot) { return slot.schedule_type === 'available'; })) {
            cell.style.background = '#dcfce7';
            cell.title = 'Available';
          }
          calendar.appendChild(cell);
        }
      }

      const prev = document.getElementById('calendar-prev');
      const next = document.getElementById('calendar-next');
      if (prev) prev.addEventListener('click', function () {
        calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1);
        renderCalendar();
      });
      if (next) next.addEventListener('click', function () {
        calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1);
        renderCalendar();
      });

      async function loadSchedule() {
        showStatus(status, 'Loading schedule...', false);
        const result = await request('/musician/schedule');
        scheduleRecords = result.schedule;
        renderCalendar();
        list.textContent = '';
        if (!result.schedule.length) {
          showStatus(status, 'No schedule records available. Add an availability slot below.', false);
          return;
        }
        result.schedule.forEach(function (slot) {
          const card = document.createElement('article');
          card.className = 'card';
          const heading = document.createElement('strong');
          heading.textContent = `${slot.schedule_date} · ${slot.start_time || 'All day'}${slot.end_time ? `–${slot.end_time}` : ''}`;
          const detail = document.createElement('div');
          detail.className = 'muted';
          detail.textContent = `${slot.schedule_type}${slot.notes ? ` · ${slot.notes}` : ''}`;
          card.appendChild(heading);
          card.appendChild(detail);
          if (!slot.booking_id) {
            const actions = document.createElement('div');
            actions.className = 'inline-actions';
            actions.style.marginTop = '10px';
            const edit = document.createElement('button');
            edit.type = 'button';
            edit.className = 'btn btn-secondary';
            edit.textContent = 'Edit';
            edit.addEventListener('click', function () {
              document.getElementById('schedule-date').value = slot.schedule_date;
              document.getElementById('schedule-start').value = slot.start_time || '';
              document.getElementById('schedule-end').value = slot.end_time || '';
              document.getElementById('schedule-type').value = slot.schedule_type;
              document.getElementById('schedule-notes').value = slot.notes || '';
              scheduleForm.dataset.editId = slot.schedule_id;
              showStatus(status, 'Editing schedule record.', false);
            });
            const remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'btn';
            remove.textContent = 'Remove';
            remove.addEventListener('click', async function () {
              if (!window.confirm('Remove this schedule record?')) return;
              try {
                await request(`/musician/schedule/${encodeURIComponent(slot.schedule_id)}`, { method: 'DELETE' });
                await loadSchedule();
              } catch (error) { showStatus(status, error.message, true); }
            });
            actions.appendChild(edit);
            actions.appendChild(remove);
            card.appendChild(actions);
          } else {
            const protectedLabel = document.createElement('span');
            protectedLabel.className = 'badge';
            const labels = {
              booked: 'Confirmed booking',
              pending: 'Pending booking',
              completed: 'Completed booking',
              cancelled: 'Cancelled booking'
            };
            protectedLabel.textContent = labels[slot.schedule_type] || 'Booking record';
            card.appendChild(protectedLabel);
          }
          list.appendChild(card);
        });
        showStatus(status, `${result.schedule.length} schedule record(s).`, false);
      }

      scheduleForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        const button = scheduleForm.querySelector('button[type="submit"]');
        const payload = {
          date: document.getElementById('schedule-date').value,
          start_time: document.getElementById('schedule-start').value || null,
          end_time: document.getElementById('schedule-end').value || null,
          schedule_type: document.getElementById('schedule-type').value,
          notes: document.getElementById('schedule-notes').value
        };
        button.disabled = true;
        try {
          const editId = scheduleForm.dataset.editId;
          if (editId) {
            await request(`/musician/schedule/${encodeURIComponent(editId)}`, { method: 'PUT', body: payload });
            delete scheduleForm.dataset.editId;
          } else {
            await request('/musician/schedule', { method: 'POST', body: payload });
          }
          scheduleForm.reset();
          await loadSchedule();
        } catch (error) {
          showStatus(status, error.message, true);
        } finally {
          button.disabled = false;
        }
      });
      loadSchedule().catch(function (error) { showStatus(status, error.message, true); });
    }

    const profileForm = document.getElementById('client-profile-form') ||
      document.getElementById('musician-profile-form');
    if (profileForm) {
      const isMusician = profileForm.id === 'musician-profile-form';
      const status = profileForm.querySelector('[data-api-status]');
      request('/profile')
        .then(function (result) {
          const user = result.user;
          const values = {
            name: isMusician ? 'artist-name' : 'display-name',
            email: isMusician ? 'artist-email' : 'profile-email',
            location: isMusician ? 'artist-location' : 'location',
            bio: isMusician ? 'artist-bio' : 'profile-bio',
            genre: isMusician ? 'artist-genre' : 'music-genre',
            hourly_rate: 'artist-rate'
          };
          Object.keys(values).forEach(function (key) {
            const field = document.getElementById(values[key]);
            if (!field || user[key] === null || user[key] === undefined) return;
            field.value = key === 'hourly_rate' ? String(user[key]) : user[key];
          });
        })
        .catch(function (error) {
          showStatus(status, `${error.message} Sign in first, then reopen this page.`, true);
        });

      const saveButton = profileForm.querySelector('[data-save-profile]');
      if (saveButton) {
        saveButton.addEventListener('click', async function () {
          const payload = {
            name: document.getElementById(isMusician ? 'artist-name' : 'display-name').value,
            location: document.getElementById(isMusician ? 'artist-location' : 'location').value,
            bio: document.getElementById(isMusician ? 'artist-bio' : 'profile-bio').value,
            genre: document.getElementById(isMusician ? 'artist-genre' : 'music-genre').value
          };
          if (isMusician) payload.hourly_rate = document.getElementById('artist-rate').value;
          saveButton.disabled = true;
          try {
            await request('/profile', { method: 'PATCH', body: payload });
            showStatus(status, 'Profile saved.', false);
          } catch (error) {
            showStatus(status, error.message, true);
          } finally {
            saveButton.disabled = false;
          }
        });
      }
    }
  });

  window.GigFinderAPI = { request };
})();
