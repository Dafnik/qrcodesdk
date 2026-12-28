# Do not guarantee identical output across releases

Within one version, the same payload and options give the same output. Between versions, modules,
markup, and bytes can change as long as the payload and documented behavior stay the same. Freezing
the output would block better mask selection, smaller markup, and encoder fixes. Applications that
compare exact files pin the SDK version and keep their own fixtures.
