function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function validateSubmission(body) {
  const teamId = body?.team_id;
  const submittedBy = body?.submitted_by;
  const firstPreference = body?.first_preference;
  const secondPreference = body?.second_preference;
  const thirdPreference = body?.third_preference;

  if (
    !isNonEmptyString(teamId) ||
    !isNonEmptyString(submittedBy) ||
    !isNonEmptyString(firstPreference) ||
    !isNonEmptyString(secondPreference) ||
    !isNonEmptyString(thirdPreference)
  ) {
    return {
      ok: false,
      message: 'All fields are mandatory: team_id, submitted_by, first_preference, second_preference, third_preference.'
    };
  }

  const normalized = {
    team_id: teamId.trim(),
    submitted_by: submittedBy.trim(),
    first_preference: firstPreference.trim(),
    second_preference: secondPreference.trim(),
    third_preference: thirdPreference.trim()
  };

  const uniquePreferences = new Set([
    normalized.first_preference,
    normalized.second_preference,
    normalized.third_preference
  ]);

  if (uniquePreferences.size !== 3) {
    return {
      ok: false,
      message: 'All three preferences must be different.'
    };
  }

  return {
    ok: true,
    data: normalized
  };
}
