import { fail } from '@sveltejs/kit';
import type { Actions } from './$types';
import { getEmployeeForMessage } from '$lib/server/employees';
import { supabaseAdmin } from '$lib/server/supabase';

export const actions: Actions = {
	send: async ({ request }) => {
		const form = await request.formData();

		// Honeypot: real users never fill this hidden field. Bots that
		// autofill every field will, so we quietly no-op instead of erroring
		// (an error response teaches the bot which field to skip).
		if (String(form.get('website') ?? '').length > 0) {
			return { success: true };
		}

		const empid = String(form.get('empid') ?? '').trim();
		const body = String(form.get('body') ?? '').trim();
		const senderName = String(form.get('senderName') ?? '').trim().slice(0, 100) || null;

		if (!empid) return fail(400, { message: 'Эхлээд хүлээн авагчаа сонгоно уу.' });
		if (body.length < 1 || body.length > 2000) {
			return fail(400, { message: 'Талархлын мессеж 1-ээс 2000 тэмдэгтийн хооронд байх ёстой.', body });
		}

		let employee;
		try {
			employee = await getEmployeeForMessage(empid);
		} catch {
			return fail(400, { message: 'Тухайн хүн олдсонгүй.', body });
		}

		const { error } = await supabaseAdmin.from('anonymous_messages').insert({
			recipient_empid: employee.empid,
			recipient_name: `${employee.empfname} ${employee.emplname}`.trim(),
			recipient_email: employee.email,
			sender_name: senderName,
			body
		});

		if (error) return fail(500, { message: 'Талархлын мессежийг илгээж чадсангүй. Дахин оролдоно уу.', body });

		return { success: true };
	}
};
