const sendEmail = async (email) => {
    await new Promise((resolve) => {
        setTimeout(resolve, 5000)
    })

    console.log("Mail send Successfully")
}

export default sendEmail